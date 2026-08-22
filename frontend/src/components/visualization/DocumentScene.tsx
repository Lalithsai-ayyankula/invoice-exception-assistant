import React, { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Line, OrbitControls, RoundedBox, Text } from '@react-three/drei'
import * as THREE from 'three'
import { Exception, Match } from '../../types'

const getLineY = (lineNumber: number, lineCount: number) => {
  const visibleCount = Math.max(Math.min(lineCount, 8), 1)
  const spacing = visibleCount > 1 ? 3.7 / (visibleCount - 1) : 0
  return 1.85 - Math.min(Math.max(lineNumber - 1, 0), visibleCount - 1) * spacing
}

const getAccent = (label: string) => label === 'Invoice' ? '#45c7ff' : '#50e4ae'

interface DocumentPlaneProps {
  position: [number, number, number]
  color: string
  label: string
  lineCount: number
  isSelected: boolean
}

const DocumentPlane: React.FC<DocumentPlaneProps> = ({
  position, 
  color, 
  label, 
  lineCount,
  isSelected 
}) => {
  const groupRef = useRef<THREE.Group>(null!)
  const [hovered, setHovered] = useState(false)
  
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, hovered || isSelected ? 0.12 : 0, 0.08)
    }
  })
  
  const accent = getAccent(label)

  return (
    <group ref={groupRef} position={position} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
      {[0.18, 0.1, 0.02].map((z, index) => (
        <RoundedBox key={z} args={[2.55, 5.5, 0.16]} radius={0.16} smoothness={3} position={[-(index + 1) * 0.045, (index + 1) * 0.045, -z]}>
          <meshStandardMaterial color={index === 2 ? color : '#162b3a'} roughness={0.62} metalness={0.2} />
        </RoundedBox>
      ))}
      <mesh position={[0, 2.04, 0.13]}>
        <planeGeometry args={[2.16, 0.045]} />
        <meshBasicMaterial color={accent} />
      </mesh>
      <Text position={[-0.88, 2.34, 0.14]} fontSize={0.18} color={accent} anchorX="left" anchorY="middle">{label === 'Invoice' ? '01' : '02'}</Text>
      <Text position={[-0.5, 2.34, 0.14]} fontSize={0.22} color="#f8fafc" anchorX="left" anchorY="middle">{label.toUpperCase()}</Text>
      <Text position={[0, 2.02, 0.14]} fontSize={0.105} color="#8da4b4" anchorX="center" anchorY="middle">{`${lineCount} line${lineCount === 1 ? '' : 's'} indexed`}</Text>
      {Array.from({ length: Math.min(lineCount, 8) }).map((_, i) => (
        <group key={i} position={[0, 1.85 - i * (Math.min(lineCount, 8) > 1 ? 3.7 / (Math.min(lineCount, 8) - 1) : 0), 0.14]}>
          <mesh position={[-0.87, 0, 0]}><circleGeometry args={[0.065, 16]} /><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.08, 0, 0]}><planeGeometry args={[1.38, 0.035]} /><meshBasicMaterial color="#426071" /></mesh>
          <Text position={[-0.68, 0, 0.01]} fontSize={0.1} color="#cbd5e1" anchorX="left" anchorY="middle">{`LINE ${String(i + 1).padStart(2, '0')}`}</Text>
        </group>
      ))}
      {lineCount > 8 && <Text position={[0, -2.34, 0.14]} fontSize={0.1} color="#64748b" anchorX="center" anchorY="middle">{`+ ${lineCount - 8} more lines`}</Text>}
    </group>
  )
}

interface ConnectionProps {
  start: [number, number, number]
  end: [number, number, number]
  color: string
  lineWidth?: number
  selected?: boolean
}

const Connection: React.FC<ConnectionProps> = ({ start, end, color, lineWidth = 2, selected = false }) => {
  const points = useMemo(() => [
    new THREE.Vector3(...start),
    new THREE.Vector3(...start).lerp(new THREE.Vector3(...end), 0.5).setZ(0.43),
    new THREE.Vector3(...end)
  ], [start, end])
  
  return (
    <>
      <Line points={new THREE.QuadraticBezierCurve3(points[0], points[1], points[2]).getPoints(28)} color={color} lineWidth={lineWidth} transparent opacity={selected ? 1 : 0.62} />
      <Line points={[points[0], points[2]]} color={color} lineWidth={0.6} transparent opacity={0.16} />
      <mesh position={points[0]}>
        <sphereGeometry args={[selected ? 0.13 : 0.07, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={selected ? 0.55 : 0.16} />
      </mesh>
      <mesh position={points[2]}>
        <sphereGeometry args={[selected ? 0.13 : 0.07, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={selected ? 0.55 : 0.16} />
      </mesh>
    </>
  )
}

interface DocumentSceneProps {
  invoiceLineCount: number
  poLineCount: number
  matches: Match[]
  exceptions: Exception[]
  selectedExceptionId: string | null
  onExceptionSelect: (id: string) => void
}

const SceneContent: React.FC<DocumentSceneProps> = ({
  invoiceLineCount,
  poLineCount,
  matches,
  exceptions,
  selectedExceptionId,
  onExceptionSelect
}) => {
  const [hoveredConnectionId, setHoveredConnectionId] = useState<string | null>(null)
  const connections = matches.map(match => {
    const exception = exceptions.find(e => e.invoice_line === match.invoice_line && e.po_line === match.po_line)

    let color = '#10b981'
    if (exception) {
      if (exception.severity === 'CRITICAL') color = '#ef4444'
      else if (exception.severity === 'HIGH') color = '#f59e0b'
      else color = '#fbbf24'
    }

    const startY = getLineY(match.invoice_line, invoiceLineCount)
    const endY = getLineY(match.po_line ?? match.invoice_line, poLineCount)

    return {
      id: match.invoice_line + '-' + (match.po_line ?? 'none'),
      start: [-1.34, startY, 0.25] as [number, number, number],
      end: [1.34, endY, 0.25] as [number, number, number],
      color,
      exceptionId: exception?.exception_id,
      unmatched: match.po_line === null,
      ambiguous: match.status === 'AMBIGUOUS',
      selected: exception?.exception_id === selectedExceptionId,
      status: match.status
    }
  })

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 7, 6]} intensity={1.5} color="#d9f4ff" />
      <pointLight position={[0, 0, 5]} intensity={2.2} color="#2dd4bf" />
      <pointLight position={[-5, 1, 3]} intensity={1.2} color="#38bdf8" />

      <Float speed={1.4} rotationIntensity={0.04} floatIntensity={0.15}>
        <group rotation={[0.03, -0.08, 0]}>
          <mesh position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.22, 0.018, 10, 64]} />
            <meshBasicMaterial color="#44dbc0" transparent opacity={0.55} />
          </mesh>
          <mesh position={[0, 0, -0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.82, 0.012, 10, 64]} />
            <meshBasicMaterial color="#4cc9ff" transparent opacity={0.35} />
          </mesh>
          <mesh position={[0, 0, -0.2]}>
            <icosahedronGeometry args={[0.28, 1]} />
            <meshStandardMaterial color="#174c5a" emissive="#25c9bb" emissiveIntensity={0.8} roughness={0.28} metalness={0.5} />
          </mesh>
          <Text position={[0, -0.58, 0]} fontSize={0.11} color="#a8d8d7" anchorX="center" anchorY="middle">MATCH CORE</Text>
        </group>
      </Float>

      <DocumentPlane
        position={[-2.55, 0, 0]}
        color="#1b3444"
        label="Invoice"
        lineCount={invoiceLineCount}
        isSelected={false}
      />

      <DocumentPlane
        position={[2.55, 0, 0]}
        color="#203d3b"
        label="Purchase Order"
        lineCount={poLineCount}
        isSelected={false}
      />

      {connections.map(conn => {
        const isSelected = !!conn.selected
        const lineColor = conn.unmatched || conn.ambiguous ? '#f59e0b' : conn.color

        return (
          <group
            key={conn.id}
            onClick={() => conn.exceptionId && onExceptionSelect(conn.exceptionId)}
            onPointerOver={(e) => {
              e.stopPropagation()
              setHoveredConnectionId(conn.id)
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              setHoveredConnectionId(null)
              document.body.style.cursor = 'default'
            }}
          >
            <Connection
              start={conn.start}
              end={conn.end}
              color={isSelected || hoveredConnectionId === conn.id ? '#f8fafc' : lineColor}
              lineWidth={isSelected ? 4 : hoveredConnectionId === conn.id ? 3 : conn.exceptionId ? 2.5 : 1.5}
              selected={isSelected || hoveredConnectionId === conn.id}
            />
          </group>
        )
      })}

      <OrbitControls enableZoom enableRotate enablePan={false} minDistance={7} maxDistance={15} target={[0, 0, 0]} />
    </>
  )
}

const DocumentScene: React.FC<DocumentSceneProps> = (props) => {
  const hasDocuments = props.invoiceLineCount > 0 || props.poLineCount > 0
  const relationshipSummary = props.matches.length === 0
    ? 'No line relationships are available.'
    : `${props.matches.length} invoice to purchase order relationship${props.matches.length === 1 ? '' : 's'} shown.`

  if (!hasDocuments) {
    return (
      <div className="flex h-[280px] w-full items-center justify-center rounded-md border border-dashed border-border bg-black/20 p-6 text-center">
        <div>
          <p className="text-sm font-semibold text-foreground">Relationship data unavailable</p>
          <p className="mt-1 text-xs text-muted-foreground">Invoice and purchase order line data are required.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relationship-scene relative h-[360px] w-full overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" role="img" tabIndex={0} aria-label={`Invoice and purchase order relationship visualization. ${relationshipSummary}`}>
      <Canvas
        camera={{ position: [0, 0, 10], fov: 48 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ width: '100%', height: '100%' }}
      >
        <SceneContent {...props} />
      </Canvas>
      <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-slate-400" aria-hidden="true">
        <span className="relationship-chip relationship-chip-invoice">Invoice source</span><span className="relationship-chip">Live match graph</span><span className="relationship-chip relationship-chip-po">PO source</span>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 text-[9px] uppercase tracking-[0.12em] text-slate-400" aria-hidden="true">
        <span><i className="relationship-dot relationship-dot-match" />Matched</span><span><i className="relationship-dot relationship-dot-warning" />Review</span><span><i className="relationship-dot relationship-dot-critical" />Critical</span>
      </div>
      {props.matches.length === 0 && (
        <div className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-md border border-border/80 bg-background/85 px-3 py-2 text-center backdrop-blur-sm" role="status">
          <p className="text-xs font-medium text-foreground">No line relationships found</p>
          <p className="mt-1 text-[11px] text-muted-foreground">The available document lines could not be paired.</p>
        </div>
      )}
      <span className="sr-only">{relationshipSummary} Select a highlighted relationship to review its exception.</span>
    </div>
  )
}

export default DocumentScene
