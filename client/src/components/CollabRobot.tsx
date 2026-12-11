
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { RoundedBox, Line, Text } from '@react-three/drei'

type RobotModelProps = {
  hovered: boolean
}

function RobotModel({ hovered }: RobotModelProps) {
  const robotRef = useRef<THREE.Group>(null!)
  const wavingArmRef = useRef<THREE.Group>(null!)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    if (robotRef.current) {
      robotRef.current.position.y = Math.sin(t * 1.8) * 0.09
      robotRef.current.rotation.y = Math.sin(t * 0.7) * 0.07
      robotRef.current.rotation.z = Math.sin(t * 1.2) * 0.025
    }

    if (wavingArmRef.current) {
      const wave = hovered
        ? Math.sin(t * 7) * 0.35
        : Math.sin(t * 1.5) * 0.035

      wavingArmRef.current.rotation.z = -0.55 + wave
    }
  })

  const white = '#f8f7ff'
  const lavender = '#c9b8ff'
  const purple = '#8954ed'
  const darkPurple = '#48218f'

  return (
    <group
      ref={robotRef}
      position={[0, -0.05, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
      }}
    >
      {/* ANTENNA */}
      <mesh position={[0, 1.72, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.28, 16]} />
        <meshStandardMaterial color={purple} metalness={0.7} roughness={0.25} />
      </mesh>

      <mesh position={[0, 1.91, 0]}>
        <sphereGeometry args={[0.14, 32, 32]} />
        <meshStandardMaterial
          color="#a77aff"
          emissive="#813cff"
          emissiveIntensity={2.5}
          metalness={0.3}
          roughness={0.15}
        />
      </mesh>

      <pointLight position={[0, 1.95, 0.2]} color="#9a60ff" intensity={1.5} distance={1.2} />

      {/* HEAD */}
      <group position={[0, 0.92, 0]}>
        <RoundedBox args={[1.48, 1.18, 0.9]} radius={0.3} smoothness={6}>
          <meshPhysicalMaterial
            color={white}
            metalness={0.35}
            roughness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.12}
          />
        </RoundedBox>

        {/* Purple head trim */}
        <mesh position={[0, -0.48, 0.015]}>
          <boxGeometry args={[0.92, 0.055, 0.92]} />
          <meshStandardMaterial color={lavender} metalness={0.65} roughness={0.25} />
        </mesh>

        {/* FACE SCREEN */}
        <RoundedBox
          args={[1.16, 0.72, 0.13]}
          radius={0.2}
          smoothness={8}
          position={[0, 0.02, 0.47]}
        >
          <meshPhysicalMaterial
            color="#171126"
            roughness={0.12}
            metalness={0.35}
            clearcoat={1}
          />
        </RoundedBox>

        {/* Glowing eyes */}
        {[-0.27, 0.27].map((x) => (
          <group key={x} position={[x, 0.1, 0.56]}>
            <mesh scale={[0.105, 0.145, 0.045]}>
              <sphereGeometry args={[1, 24, 24]} />
              <meshStandardMaterial
                color="#d6baff"
                emissive="#a66aff"
                emissiveIntensity={3}
              />
            </mesh>
            <pointLight color="#a66aff" intensity={0.25} distance={0.45} />
          </group>
        ))}

        {/* Smiling mouth */}
        <Line
          points={[
            [-0.19, -0.18, 0.565],
            [-0.1, -0.24, 0.57],
            [0, -0.26, 0.57],
            [0.1, -0.24, 0.57],
            [0.19, -0.18, 0.565],
          ]}
          color="#c39aff"
          lineWidth={3}
        />

        {/* Left ear */}
        <group position={[-0.79, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.25, 32, 32]} />
            <meshStandardMaterial color={purple} metalness={0.65} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.15]} scale={[0.65, 0.65, 0.35]}>
            <sphereGeometry args={[0.2, 24, 24]} />
            <meshStandardMaterial color={lavender} metalness={0.5} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.22]}>
            <sphereGeometry args={[0.055, 20, 20]} />
            <meshStandardMaterial color="#ffffff" emissive="#a66aff" emissiveIntensity={2} />
          </mesh>
        </group>

        {/* Right ear */}
        <group position={[0.79, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.25, 32, 32]} />
            <meshStandardMaterial color={purple} metalness={0.65} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.15]} scale={[0.65, 0.65, 0.35]}>
            <sphereGeometry args={[0.2, 24, 24]} />
            <meshStandardMaterial color={lavender} metalness={0.5} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.22]}>
            <sphereGeometry args={[0.055, 20, 20]} />
            <meshStandardMaterial color="#ffffff" emissive="#a66aff" emissiveIntensity={2} />
          </mesh>
        </group>
      </group>

      {/* NECK */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.22, 0.25, 0.25, 32]} />
        <meshStandardMaterial color={darkPurple} metalness={0.75} roughness={0.25} />
      </mesh>

      {/* BODY */}
      <group position={[0, -0.52, 0]}>
        <RoundedBox args={[1.2, 1.05, 0.72]} radius={0.22} smoothness={6}>
          <meshPhysicalMaterial
            color={white}
            metalness={0.3}
            roughness={0.22}
            clearcoat={1}
          />
        </RoundedBox>

        {/* Chest purple panel */}
        <RoundedBox
          args={[0.68, 0.62, 0.09]}
          radius={0.12}
          smoothness={6}
          position={[0, 0.02, 0.38]}
        >
          <meshStandardMaterial color="#eee7ff" metalness={0.45} roughness={0.25} />
        </RoundedBox>

        {/* C emblem */}
        <Text
          position={[0, 0.02, 0.445]}
          fontSize={0.48}
          color="#8954ed"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.008}
          outlineColor="#c8aaff"
        >
          C
        </Text>

        {/* Chest lights */}
        {[-0.42, 0.42].map((x) => (
          <mesh key={x} position={[x, -0.37, 0.37]}>
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshStandardMaterial
              color="#bd9aff"
              emissive="#9655ff"
              emissiveIntensity={2}
            />
          </mesh>
        ))}

        {/* Waist */}
        <RoundedBox args={[0.78, 0.18, 0.62]} radius={0.07} position={[0, -0.57, 0]}>
          <meshStandardMaterial color={lavender} metalness={0.6} roughness={0.25} />
        </RoundedBox>
      </group>

      {/* LEFT ARM */}
      <group position={[-0.68, -0.27, 0]}>
        <mesh position={[-0.12, -0.2, 0]} rotation={[0, 0, 0.35]}>
          <capsuleGeometry args={[0.105, 0.35, 8, 16]} />
          <meshPhysicalMaterial color={white} metalness={0.35} roughness={0.2} />
        </mesh>
        <mesh position={[-0.24, -0.43, 0]}>
          <sphereGeometry args={[0.14, 24, 24]} />
          <meshStandardMaterial color={purple} metalness={0.6} roughness={0.25} />
        </mesh>
      </group>

      {/* RIGHT WAVING ARM */}
      <group ref={wavingArmRef} position={[0.68, -0.27, 0]}>
        <mesh position={[0.12, -0.2, 0]} rotation={[0, 0, -0.35]}>
          <capsuleGeometry args={[0.105, 0.35, 8, 16]} />
          <meshPhysicalMaterial color={white} metalness={0.35} roughness={0.2} />
        </mesh>

        <mesh position={[0.24, -0.43, 0]}>
          <sphereGeometry args={[0.14, 24, 24]} />
          <meshStandardMaterial color={purple} metalness={0.6} roughness={0.25} />
        </mesh>

        {/* Fingers */}
        {[-0.07, 0, 0.07].map((x) => (
          <mesh key={x} position={[0.24 + x, -0.55, 0.015]}>
            <capsuleGeometry args={[0.035, 0.09, 6, 12]} />
            <meshStandardMaterial color={white} metalness={0.3} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* LEFT LEG */}
      <group position={[-0.32, -1.2, 0]}>
        <mesh position={[0, -0.13, 0]}>
          <capsuleGeometry args={[0.13, 0.28, 8, 16]} />
          <meshPhysicalMaterial color={white} metalness={0.3} roughness={0.22} />
        </mesh>
        <RoundedBox args={[0.34, 0.19, 0.42]} radius={0.08} position={[0, -0.36, 0.08]}>
          <meshStandardMaterial color={purple} metalness={0.55} roughness={0.25} />
        </RoundedBox>
      </group>

      {/* RIGHT LEG */}
      <group position={[0.32, -1.2, 0]}>
        <mesh position={[0, -0.13, 0]}>
          <capsuleGeometry args={[0.13, 0.28, 8, 16]} />
          <meshPhysicalMaterial color={white} metalness={0.3} roughness={0.22} />
        </mesh>
        <RoundedBox args={[0.34, 0.19, 0.42]} radius={0.08} position={[0, -0.36, 0.08]}>
          <meshStandardMaterial color={purple} metalness={0.55} roughness={0.25} />
        </RoundedBox>
      </group>
    </group>
  )
}

type CollabRobotProps = {
  onClick?: () => void
}

export default function CollabRobot({ onClick }: CollabRobotProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="Open CollabAI Assistant"
      title="Ask AI"
      className="fixed bottom-2 left-3 z-[60] h-[195px] w-[165px] cursor-pointer border-0 bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 rounded-2xl"
    >
      <Canvas
        camera={{ position: [0, 0, 5.5], fov: 35 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={1.5} />
        <directionalLight position={[3, 4, 5]} intensity={2.2} />
        <directionalLight position={[-3, 1, 2]} intensity={1.1} color="#c7aaff" />
        <pointLight position={[0, -1, 2]} intensity={0.5} color="#9255ff" />

        <RobotModel hovered={hovered} />
      </Canvas>
    </button>
  )
}
