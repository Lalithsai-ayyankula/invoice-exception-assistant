from dataclasses import dataclass
import json
from pathlib import Path
from threading import Lock
from typing import Any

from ..schemas.domain import AnalysisRecord


@dataclass(frozen=True)
class StoredFile:
    file_id: str
    filename: str
    path: Path


class InMemoryReviewRepository:
    """Review state with JSON-backed completed analyses for this deployment."""

    def __init__(self, analysis_path: Path | None = None) -> None:
        self._files: dict[str, StoredFile] = {}
        self._results: dict[str, Any] = {}
        self._analyses: dict[str, AnalysisRecord] = {}
        self._invoice_numbers: set[str] = set()
        self._lock = Lock()
        self._analysis_path = analysis_path or Path(__file__).resolve().parents[2] / 'data' / 'analyses.json'
        self._load_analyses()

    def _load_analyses(self) -> None:
        try:
            records = json.loads(self._analysis_path.read_text(encoding='utf-8'))
        except (FileNotFoundError, OSError, json.JSONDecodeError):
            records = []
        if not isinstance(records, list):
            return
        for raw_record in records:
            try:
                record = AnalysisRecord.model_validate(raw_record)
            except Exception:
                continue
            self._analyses[record.analysis_id] = record
            self._results[record.invoice_id] = record.result
            if record.invoice_number:
                self._invoice_numbers.add(record.invoice_number)

    def _persist_analyses(self) -> None:
        self._analysis_path.parent.mkdir(parents=True, exist_ok=True)
        temporary_path = self._analysis_path.with_suffix('.tmp')
        temporary_path.write_text(json.dumps([record.model_dump(mode='json') for record in self._analyses.values()]), encoding='utf-8')
        temporary_path.replace(self._analysis_path)

    def add_file(self, stored_file: StoredFile) -> None:
        with self._lock:
            self._files[stored_file.file_id] = stored_file

    def get_file(self, file_id: str) -> StoredFile | None:
        with self._lock:
            return self._files.get(file_id)

    def remove_file(self, file_id: str) -> None:
        with self._lock:
            stored_file = self._files.pop(file_id, None)
        if stored_file:
            stored_file.path.unlink(missing_ok=True)

    def add_result(self, invoice_id: str, result: Any, invoice_number: str | None) -> None:
        with self._lock:
            self._results[invoice_id] = result
            if invoice_number:
                self._invoice_numbers.add(invoice_number)

    def add_analysis(self, record: AnalysisRecord) -> None:
        with self._lock:
            self._analyses[record.analysis_id] = record
            self._results[record.invoice_id] = record.result
            if record.invoice_number:
                self._invoice_numbers.add(record.invoice_number)
            self._persist_analyses()

    def list_analyses(self) -> list[AnalysisRecord]:
        with self._lock:
            return sorted(self._analyses.values(), key=lambda record: record.created_at, reverse=True)

    def get_analysis(self, analysis_id: str) -> AnalysisRecord | None:
        with self._lock:
            return self._analyses.get(analysis_id)

    def remove_analysis(self, analysis_id: str) -> bool:
        with self._lock:
            record = self._analyses.pop(analysis_id, None)
            if record is None:
                return False
            self._results.pop(record.invoice_id, None)
            self._invoice_numbers.discard(record.invoice_number)
            self._persist_analyses()
            return True

    def get_result(self, invoice_id: str) -> Any | None:
        with self._lock:
            return self._results.get(invoice_id)
    
    def iter_results(self) -> list[Any]:
        with self._lock:
            return list(self._results.values())

    def has_invoice_number(self, invoice_number: str | None) -> bool:
        return bool(invoice_number) and invoice_number in self._invoice_numbers

    def remove_result(self, invoice_id: str) -> None:
        with self._lock:
            self._results.pop(invoice_id, None)

    def remove_review(self, invoice_id: str) -> None:
        self.remove_result(invoice_id)
        self.remove_file(invoice_id)


repository = InMemoryReviewRepository()
