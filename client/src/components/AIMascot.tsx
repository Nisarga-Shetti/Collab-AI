import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Sparkles } from '@react-three/drei'
import * as THREE from 'three'

export type MascotState = 'idle' | 'thinking' | 'speaking'

type AIMascotProps = {
  state?: MascotState
}

function Robot({ state }: { state: MascotState }) {
  const robotRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const eyeRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime()

    if (robotRef.current) {
      robotRef.current.rotation.y =
        Math.sin(time * 0.5) * 0.12

      if (state === 'thinking') {
        robotRef.current.rotation.z =
          Math.sin(time * 2) * 0.06

        robotRef.current.position.y =
          Math.sin(time * 3) * 0.08
      } else if (state === 'speaking') {
        robotRef.current.position.y =
          Math.sin(time * 12) * 0.045
      } else {
        robotRef.current.rotation.z =
          THREE.MathUtils.lerp(
            robotRef.current.rotation.z,
            0,
            0.08
          )

        robotRef.current.position.y =
          Math.sin(time * 1.5) * 0.04
      }
    }

    if (headRef.current && state === 'thinking') {
      headRef.current.rotation.z =
        Math.sin(time * 2) * 0.12
    } else if (headRef.current) {
      headRef.current.rotation.z =
        THREE.MathUtils.lerp(
          headRef.current.rotation.z,
          0,
          0.08
        )
    }

    if (leftArmRef.current && rightArmRef.current) {
      const movement =
        state === 'speaking'
          ? Math.sin(time * 8) * 0.3
          : state === 'thinking'
            ? Math.sin(time * 2) * 0.12
            : Math.sin(time * 1.5) * 0.08

      leftArmRef.current.rotation.z = movement
      rightArmRef.current.rotation.z = -movement
    }

    if (eyeRef.current) {
      const pulse =
        state === 'thinking'
          ? 0.7 + Math.sin(time * 6) * 0.3
          : 1

      eyeRef.current.scale.y = pulse
    }
  })

  return (
    <group ref={robotRef}>
      {/* Body */}
      <mesh position={[0, -0.55, 0]}>
        <capsuleGeometry args={[0.48, 0.55, 8, 16]} />
        <meshStandardMaterial
          color="#b9a0ff"
          metalness={0.35}
          roughness={0.3}
        />
      </mesh>

      {/* Chest light */}
      <mesh position={[0, -0.42, 0.46]}>
        <sphereGeometry args={[0.09, 24, 24]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#a855f7"
          emissiveIntensity={2}
        />
      </mesh>

      {/* Head */}
      <group ref={headRef} position={[0, 0.35, 0]}>
        <mesh>
          <sphereGeometry args={[0.62, 48, 48]} />
          <meshStandardMaterial
            color="#f2edff"
            metalness={0.15}
            roughness={0.25}
          />
        </mesh>

        {/* Face screen */}
        <mesh position={[0, 0, 0.48]} scale={[1, 0.72, 0.12]}>
          <sphereGeometry args={[0.48, 32, 32]} />
          <meshStandardMaterial
            color="#24133d"
            metalness={0.2}
            roughness={0.2}
          />
        </mesh>

        {/* Left eye */}
        <mesh position={[-0.19, 0.06, 0.555]}>
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial
            color="#c4b5fd"
            emissive="#a78bfa"
            emissiveIntensity={2.5}
          />
        </mesh>

        {/* Right eye */}
        <mesh
          ref={eyeRef}
          position={[0.19, 0.06, 0.555]}
        >
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial
            color="#c4b5fd"
            emissive="#a78bfa"
            emissiveIntensity={2.5}
          />
        </mesh>

        {/* Cute smile */}
        <mesh position={[0, -0.13, 0.56]}>
          <torusGeometry args={[0.09, 0.018, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#c4b5fd" />
        </mesh>

        {/* Antenna */}
        <mesh position={[0, 0.68, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.22, 16]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>

        <mesh position={[0, 0.82, 0]}>
          <sphereGeometry args={[0.09, 24, 24]} />
          <meshStandardMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={2}
          />
        </mesh>

        {/* Ear pieces */}
        <mesh position={[-0.59, 0, 0]}>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>

        <mesh position={[0.59, 0, 0]}>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>
      </group>

      {/* Left arm */}
      <group ref={leftArmRef} position={[-0.52, -0.42, 0]}>
        <mesh rotation={[0, 0, -0.3]}>
          <capsuleGeometry args={[0.09, 0.32, 6, 12]} />
          <meshStandardMaterial color="#c4b5fd" />
        </mesh>
        <mesh position={[-0.05, -0.22, 0]}>
          <sphereGeometry args={[0.12, 20, 20]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>
      </group>

      {/* Right arm */}
      <group ref={rightArmRef} position={[0.52, -0.42, 0]}>
        <mesh rotation={[0, 0, 0.3]}>
          <capsuleGeometry args={[0.09, 0.32, 6, 12]} />
          <meshStandardMaterial color="#c4b5fd" />
        </mesh>
        <mesh position={[0.05, -0.22, 0]}>
          <sphereGeometry args={[0.12, 20, 20]} />
          <meshStandardMaterial color="#a78bfa" />
        </mesh>
      </group>

      {/* Feet */}
      <mesh position={[-0.23, -1.08, 0.08]}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshStandardMaterial color="#8b5cf6" />
      </mesh>

      <mesh position={[0.23, -1.08, 0.08]}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshStandardMaterial color="#8b5cf6" />
      </mesh>
    </group>
  )
}

function AIMascot({ state = 'idle' }: AIMascotProps) {
  return (
    <div className="w-full h-[340px] relative">
      <Canvas
        camera={{ position: [0, 0, 4.5], fov: 45 }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={1.5} />
        <directionalLight
          position={[3, 4, 5]}
          intensity={2}
        />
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
          count={30}
          scale={3.5}
          size={2}
          speed={0.4}
          color="#c4b5fd"
        />
      </Canvas>

      <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none">
        <p className="text-sm font-semibold text-purple-200">
          {state === 'thinking'
            ? 'Thinking...'
            : state === 'speaking'
              ? 'Here to help!'
              : 'Your AI Companion'}
        </p>
      </div>
    </div>
  )
}

export default AIMascot
