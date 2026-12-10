
import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Sparkles } from '@react-three/drei'
import * as THREE from 'three'

export type MascotState = 'idle' | 'thinking' | 'speaking'

type AIMascotProps = {
  state?: MascotState
  showCaption?: boolean
}

function Robot({ state }: { state: MascotState }) {
  const robotRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const eyeRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime()

    if (robotRef.current) {
      robotRef.current.rotation.y = Math.sin(time * 0.5) * 0.12
      robotRef.current.rotation.z =
        state === 'thinking' ? Math.sin(time * 2) * 0.07 : 0

      robotRef.current.position.y =
        state === 'speaking'
          ? Math.sin(time * 12) * 0.06
          : Math.sin(time * 1.8) * 0.04
    }

    if (headRef.current) {
      headRef.current.rotation.z =
        state === 'thinking' ? Math.sin(time * 2) * 0.12 : 0
    }

    const armMovement =
      state === 'speaking'
        ? Math.sin(time * 8) * 0.35
        : state === 'thinking'
          ? Math.sin(time * 2) * 0.15
          : Math.sin(time * 1.5) * 0.08

    if (leftArmRef.current) {
      leftArmRef.current.rotation.z = armMovement
    }

    if (rightArmRef.current) {
      rightArmRef.current.rotation.z = -armMovement
    }

    if (eyeRef.current) {
      const pulse =
        state === 'thinking'
          ? 0.8 + Math.sin(time * 6) * 0.2
          : 1

      eyeRef.current.scale.y = pulse
    }
  })

  return (
    <group ref={robotRef}>

      {/* Soft shadow */}
      <mesh position={[0, -1.25, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.55, 32]} />
        <meshBasicMaterial color="#7135c9" transparent opacity={0.18} />
      </mesh>

      {/* Cute rounded body */}
      <mesh position={[0, -0.57, 0]}>
        <capsuleGeometry args={[0.43, 0.48, 8, 24]} />
        <meshStandardMaterial
          color="#ad8aff"
          metalness={0.2}
          roughness={0.28}
        />
      </mesh>

      {/* Chest decoration */}
      <mesh position={[0, -0.48, 0.405]}>
        <sphereGeometry args={[0.105, 24, 24]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#c084fc"
          emissiveIntensity={2}
        />
      </mesh>

      {/* Head */}
      <group ref={headRef} position={[0, 0.38, 0]}>

        <mesh>
          <sphereGeometry args={[0.68, 48, 48]} />
          <meshStandardMaterial
            color="#f5f0ff"
            metalness={0.12}
            roughness={0.24}
          />
        </mesh>

        {/* Face screen */}
        <mesh position={[0, -0.015, 0.49]} scale={[1, 0.77, 0.12]}>
          <sphereGeometry args={[0.49, 40, 40]} />
          <meshStandardMaterial
            color="#211333"
            metalness={0.15}
            roughness={0.2}
          />
        </mesh>

        {/* Expressive eyes */}
        <group ref={eyeRef}>
          <mesh position={[-0.19, 0.08, 0.575]}>
            <sphereGeometry args={[0.105, 32, 32]} />
            <meshStandardMaterial
              color="#d8c7ff"
              emissive="#a78bfa"
              emissiveIntensity={3}
            />
          </mesh>

          <mesh position={[0.19, 0.08, 0.575]}>
            <sphereGeometry args={[0.105, 32, 32]} />
            <meshStandardMaterial
              color="#d8c7ff"
              emissive="#a78bfa"
              emissiveIntensity={3}
            />
          </mesh>

          {/* Eye highlights */}
          <mesh position={[-0.215, 0.115, 0.66]}>
            <sphereGeometry args={[0.028, 16, 16]} />
            <meshBasicMaterial color="white" />
          </mesh>

          <mesh position={[0.165, 0.115, 0.66]}>
            <sphereGeometry args={[0.028, 16, 16]} />
            <meshBasicMaterial color="white" />
          </mesh>
        </group>

        {/* Cute pink cheeks */}
        <mesh position={[-0.32, -0.13, 0.56]} scale={[1, 0.65, 0.25]}>
          <sphereGeometry args={[0.105, 24, 24]} />
          <meshBasicMaterial color="#f5a8d5" transparent opacity={0.8} />
        </mesh>

        <mesh position={[0.32, -0.13, 0.56]} scale={[1, 0.65, 0.25]}>
          <sphereGeometry args={[0.105, 24, 24]} />
          <meshBasicMaterial color="#f5a8d5" transparent opacity={0.8} />
        </mesh>

        {/* Friendly smile */}
        <mesh position={[0, -0.19, 0.58]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.09, 0.018, 12, 32, Math.PI]} />
          <meshBasicMaterial color="#e9c9ff" />
        </mesh>

        {/* Antenna */}
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.025, 0.035, 0.2, 16]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>

        <mesh position={[0, 0.85, 0]}>
          <sphereGeometry args={[0.105, 24, 24]} />
          <meshStandardMaterial
            color="#d8b4fe"
            emissive="#a855f7"
            emissiveIntensity={3}
          />
        </mesh>

        {/* Ear pieces */}
        <mesh position={[-0.65, 0, 0]}>
          <sphereGeometry args={[0.15, 24, 24]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>

        <mesh position={[0.65, 0, 0]}>
          <sphereGeometry args={[0.15, 24, 24]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>
      </group>

      {/* Left arm */}
      <group ref={leftArmRef} position={[-0.48, -0.43, 0]}>
        <mesh rotation={[0, 0, -0.35]}>
          <capsuleGeometry args={[0.105, 0.3, 8, 16]} />
          <meshStandardMaterial color="#d5c3ff" />
        </mesh>
        <mesh position={[-0.07, -0.2, 0.02]}>
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshStandardMaterial color="#b69aff" />
        </mesh>
      </group>

      {/* Right arm */}
      <group ref={rightArmRef} position={[0.48, -0.43, 0]}>
        <mesh rotation={[0, 0, 0.35]}>
          <capsuleGeometry args={[0.105, 0.3, 8, 16]} />
          <meshStandardMaterial color="#d5c3ff" />
        </mesh>
        <mesh position={[0.07, -0.2, 0.02]}>
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshStandardMaterial color="#b69aff" />
        </mesh>
      </group>

      {/* Little feet */}
      <mesh position={[-0.23, -1.03, 0.08]}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshStandardMaterial color="#9670ed" />
      </mesh>

      <mesh position={[0.23, -1.03, 0.08]}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshStandardMaterial color="#9670ed" />
      </mesh>
    </group>
  )
}

function AIMascot({
  state = 'idle',
  showCaption = true,
}: AIMascotProps) {
  return (
    <div className="relative w-full h-[340px]">
      <Canvas
        camera={{ position: [0, 0, 4.5], fov: 45 }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={1.5} />

        <directionalLight position={[3, 4, 5]} intensity={2} />

        <pointLight
          position={[-2, 1, 2]}
          color="#a855f7"
          intensity={3}
        />

        <Float
          speed={state === 'thinking' ? 3 : 1.5}
          rotationIntensity={0.15}
          floatIntensity={0.35}
        >
          <Robot state={state} />
        </Float>

        <Sparkles
          count={25}
          scale={3.2}
          size={2}
          speed={0.4}
          color="#c4b5fd"
        />
      </Canvas>

      {showCaption && (
        <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none">
          <p className="text-sm font-semibold text-purple-200">
            {state === 'thinking'
              ? 'Thinking...'
              : state === 'speaking'
                ? 'Here to help!'
                : 'Your AI Companion'}
          </p>
        </div>
      )}
    </div>
  )
}

export default AIMascot
