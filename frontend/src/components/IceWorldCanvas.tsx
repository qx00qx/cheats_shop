import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EdgesGeometry, MathUtils, OctahedronGeometry, type Group, type Mesh, type Points, Vector3 } from "three";
import { useJourneySceneStore } from "../store/journeyScene";

const routeCount = 6;

function routeAngleFor(routeIndex: number) {
  return ((routeIndex % routeCount) + routeCount) % routeCount * (Math.PI * 2 / routeCount);
}

function CrystalMascot() {
  const worldActive = useJourneySceneStore((state) => state.worldActive);
  const crystalRef = useRef<Group>(null);
  const outerOrbitRef = useRef<Mesh>(null);
  const innerOrbitRef = useRef<Mesh>(null);
  const faceRef = useRef<Group>(null);
  const edgeGeometryRef = useRef<EdgesGeometry | null>(null);
  const { camera, size } = useThree();
  const mobile = size.width < 760;
  const lookTarget = useRef(new Vector3());
  const mascotPosition = useRef(new Vector3());
  const playerPosition = useRef(new Vector3(0, 1.7, 9));
  const playerVelocity = useRef(new Vector3());
  const cameraAngle = useRef(0);
  const previousRoute = useRef<number | null>(null);
  const flightStartAngle = useRef(0);
  const flightTargetAngle = useRef(0);
  const flightStartTime = useRef(0);
  const forward = useRef(new Vector3());
  const right = useRef(new Vector3());
  const moveDirection = useRef(new Vector3());
  const yaw = useRef(0);
  const pitch = useRef(0);
  const verticalVelocity = useRef(0);
  const jumpRequested = useRef(false);
  const keys = useRef({ forward: false, backward: false, left: false, right: false, sprint: false });

  useEffect(() => {
    if (!worldActive) return;
    playerPosition.current.set(0, 1.7, 9);
    camera.position.copy(playerPosition.current);
    playerVelocity.current.set(0, 0, 0);
    verticalVelocity.current = 0;
    yaw.current = 0;
    pitch.current = 0;
  }, [worldActive, camera]);

  useEffect(() => {
    const setKey = (event: KeyboardEvent, isDown: boolean) => {
      if (!useJourneySceneStore.getState().worldActive) return;
      if (event.code === "KeyW" || event.code === "ArrowUp") keys.current.forward = isDown;
      if (event.code === "KeyS" || event.code === "ArrowDown") keys.current.backward = isDown;
      if (event.code === "KeyA" || event.code === "ArrowLeft") keys.current.left = isDown;
      if (event.code === "KeyD" || event.code === "ArrowRight") keys.current.right = isDown;
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") keys.current.sprint = isDown;
      if (event.code === "Space" && isDown) {
        event.preventDefault();
        jumpRequested.current = true;
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => setKey(event, true);
    const handleKeyUp = (event: KeyboardEvent) => setKey(event, false);
    const handleMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== document.querySelector(".ice-companion__canvas canvas")) return;
      yaw.current -= event.movementX * 0.002;
      pitch.current = MathUtils.clamp(pitch.current - event.movementY * 0.0018, -1.35, 1.35);
    };
    const clearKeys = () => {
      keys.current = { forward: false, backward: false, left: false, right: false, sprint: false };
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("blur", clearKeys);
    };
  }, []);

  if (!edgeGeometryRef.current) {
    const sourceGeometry = new OctahedronGeometry(1.35, 0);
    edgeGeometryRef.current = new EdgesGeometry(sourceGeometry, 12);
    sourceGeometry.dispose();
  }

  useFrame(({ clock }, delta) => {
    const { pointerX, pointerY, routeIndex, reducedMotion } =
      useJourneySceneStore.getState();
    const motion = reducedMotion ? 0 : 1;
    const route = routeIndex;
    const drift = clock.elapsedTime * motion;
    const store = useJourneySceneStore.getState();
    if (store.worldActive) {
      forward.current.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
      right.current.set(Math.cos(yaw.current), 0, -Math.sin(yaw.current));
      moveDirection.current.set(0, 0, 0);
      if (keys.current.forward) moveDirection.current.add(forward.current);
      if (keys.current.backward) moveDirection.current.sub(forward.current);
      if (keys.current.right) moveDirection.current.add(right.current);
      if (keys.current.left) moveDirection.current.sub(right.current);
      if (moveDirection.current.lengthSq() > 0) moveDirection.current.normalize();

      const speed = keys.current.sprint ? 8 : 4.5;
      playerVelocity.current.x = MathUtils.damp(
        playerVelocity.current.x,
        moveDirection.current.x * speed,
        7,
        delta,
      );
      playerVelocity.current.z = MathUtils.damp(
        playerVelocity.current.z,
        moveDirection.current.z * speed,
        7,
        delta,
      );

      const nextX = playerPosition.current.x + playerVelocity.current.x * delta;
      const nextZ = playerPosition.current.z + playerVelocity.current.z * delta;
      playerPosition.current.x = MathUtils.clamp(nextX, -11.5, 11.5);
      playerPosition.current.z = MathUtils.clamp(nextZ, -78, 10.5);

      if (jumpRequested.current && playerPosition.current.y <= 1.701) {
        verticalVelocity.current = 5.2;
      }
      jumpRequested.current = false;
      verticalVelocity.current -= 16 * delta;
      playerPosition.current.y = Math.max(1.7, playerPosition.current.y + verticalVelocity.current * delta);
      if (playerPosition.current.y <= 1.7) verticalVelocity.current = 0;

      camera.position.copy(playerPosition.current);
      if (moveDirection.current.lengthSq() > 0 && !reducedMotion) {
        camera.position.y += Math.sin(clock.elapsedTime * 8) * 0.025;
      }
      camera.rotation.order = "YXZ";
      camera.rotation.set(pitch.current, yaw.current, 0);
      store.setProgress(MathUtils.clamp((10.5 - playerPosition.current.z) / 88.5, 0, 1));

      if (crystalRef.current) {
        forward.current.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
        right.current.set(Math.cos(yaw.current), 0, -Math.sin(yaw.current));
        crystalRef.current.position
          .copy(playerPosition.current)
          .addScaledVector(forward.current, 4)
          .addScaledVector(right.current, 1.8);
        crystalRef.current.position.y += 0.55 + Math.sin(drift * 0.22) * 0.08;
      }
      if (faceRef.current) faceRef.current.lookAt(camera.position);
      if (outerOrbitRef.current) outerOrbitRef.current.rotation.z += delta * 0.09 * motion;
      if (innerOrbitRef.current) innerOrbitRef.current.rotation.z -= delta * 0.13 * motion;
      return;
    }

    if (previousRoute.current !== route) {
      if (previousRoute.current === null) {
        cameraAngle.current = routeAngleFor(route);
        flightStartAngle.current = cameraAngle.current;
        flightTargetAngle.current = cameraAngle.current;
      } else {
        flightStartAngle.current = cameraAngle.current;
        const destination = routeAngleFor(route);
        let difference = (destination - cameraAngle.current + Math.PI) % (Math.PI * 2);
        if (difference < 0) difference += Math.PI * 2;
        flightTargetAngle.current = cameraAngle.current + difference - Math.PI;
        flightStartTime.current = clock.elapsedTime;
      }
      previousRoute.current = route;
    }

    const flightProgress = reducedMotion
      ? 1
      : MathUtils.clamp((clock.elapsedTime - flightStartTime.current) / 2.3, 0, 1);
    const easedFlight = flightProgress * flightProgress * flightProgress *
      (flightProgress * (flightProgress * 6 - 15) + 10);
    cameraAngle.current = MathUtils.lerp(flightStartAngle.current, flightTargetAngle.current, easedFlight);

    const travelArc = store.traveling && !reducedMotion ? Math.sin(flightProgress * Math.PI) : 0;
    const cameraRadius = (mobile ? 7 : 8.4) - travelArc * 1.1;
    camera.position.set(
      Math.sin(cameraAngle.current) * cameraRadius,
      1.9 + Math.sin(cameraAngle.current * 2) * 0.24 + travelArc * 0.3,
      Math.cos(cameraAngle.current) * cameraRadius,
    );
    lookTarget.current.set(0, 0.22, 0);
    camera.lookAt(lookTarget.current);

    mascotPosition.current.set(0, 0.28 + Math.sin(drift * 0.22) * 0.06, 0);
    if (crystalRef.current) {
      crystalRef.current.position.copy(mascotPosition.current);
      crystalRef.current.position.y += 0.06;
      crystalRef.current.rotation.x = pointerY * -0.035 * motion;
      crystalRef.current.rotation.y += delta * 0.035 * motion + pointerX * 0.00035 * motion;
      crystalRef.current.rotation.z = 0;
    }
    if (faceRef.current) faceRef.current.lookAt(camera.position);

    if (outerOrbitRef.current) outerOrbitRef.current.rotation.z += delta * 0.09 * motion;
    if (innerOrbitRef.current) innerOrbitRef.current.rotation.z -= delta * 0.13 * motion;
  });

  return (
    <>
      <group ref={crystalRef} scale={0.72}>
        <mesh scale={[0.86, 1.48, 0.72]} castShadow>
          <octahedronGeometry args={[1.35, 0]} />
          <meshPhysicalMaterial
            color="#a8e8ff"
            emissive="#1676a8"
            emissiveIntensity={0.22}
            metalness={0.16}
            roughness={0.18}
            transmission={0.58}
            thickness={1.4}
            ior={1.31}
            transparent
            opacity={0.86}
            depthWrite={false}
          />
          {edgeGeometryRef.current && (
            <lineSegments geometry={edgeGeometryRef.current} scale={1.012}>
              <lineBasicMaterial color="#d5f7ff" transparent opacity={0.72} />
            </lineSegments>
          )}
        </mesh>
        <mesh scale={[0.43, 0.83, 0.4]} rotation={[0.22, 0.28, 0]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshPhysicalMaterial
            color="#50caff"
            emissive="#178bff"
            emissiveIntensity={0.7}
            metalness={0.22}
            roughness={0.12}
            transmission={0.48}
            thickness={0.8}
            transparent
            opacity={0.8}
          />
        </mesh>
        <group ref={faceRef} position={[0, 0.17, 0.97]}>
          {[-0.26, 0.26].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh scale={[0.11, 0.075, 0.045]}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshStandardMaterial color="#06121f" emissive="#2ecfff" emissiveIntensity={1.5} />
              </mesh>
              <mesh position={[0.025, 0.018, 0.045]} scale={0.022}>
                <sphereGeometry args={[1, 10, 8]} />
                <meshBasicMaterial color="#f0fcff" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -0.19, 0.015]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.08, 0.018, 6, 16, Math.PI]} />
            <meshBasicMaterial color="#0b3149" />
          </mesh>
        </group>
        <mesh ref={outerOrbitRef} rotation={[1.04, 0.17, -0.36]}>
          <torusGeometry args={[2.05, 0.012, 8, 96]} />
          <meshBasicMaterial color="#70dfff" transparent opacity={0.58} />
        </mesh>
        <mesh ref={innerOrbitRef} rotation={[0.92, -0.28, 0.72]} scale={[0.82, 1, 1]}>
          <torusGeometry args={[2.25, 0.008, 6, 96]} />
          <meshBasicMaterial color="#a38dff" transparent opacity={0.38} />
        </mesh>
        <pointLight position={[0, 0, 0.5]} color="#67dfff" intensity={2.2} distance={7} />
      </group>
      <IceParticles
        count={mobile ? 16 : 42}
        position={[0, 0, -7]}
        scale={[14, 9, 15]}
        size={mobile ? 0.7 : 1.1}
        opacity={0.36}
        color="#9be9ff"
      />
      <IceParticles
        count={mobile ? 7 : 15}
        position={[3, -1, -6]}
        scale={[8, 8, 12]}
        size={0.9}
        opacity={0.24}
        color="#a791ff"
      />
    </>
  );
}

type IceParticlesProps = {
  count: number;
  position: [number, number, number];
  scale: [number, number, number];
  size: number;
  opacity: number;
  color: string;
};

function IceParticles({ count, position, scale, size, opacity, color }: IceParticlesProps) {
  const pointsRef = useRef<Points>(null);
  const positions = useRef(
    new Float32Array(Array.from({ length: count * 3 }, (_, index) => {
      const axis = index % 3;
      const seed = Math.sin((index + 1) * 12.9898) * 43758.5453;
      return (seed - Math.floor(seed) - 0.5) * scale[axis];
    })),
  );

  useFrame((_, delta) => {
    if (pointsRef.current) pointsRef.current.rotation.y += delta * 0.012;
  });

  return (
    <points ref={pointsRef} position={position}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions.current, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={size} transparent opacity={opacity} depthWrite={false} sizeAttenuation />
    </points>
  );
}

function WorldGates() {
  const groupRef = useRef<Group>(null);
  useFrame((_, delta) => {
    const { reducedMotion } = useJourneySceneStore.getState();
    if (groupRef.current && !reducedMotion) groupRef.current.rotation.z += delta * 0.012;
  });

  return (
    <group ref={groupRef}>
      {[-13, -23, -34].map((z, index) => (
        <group key={z} position={[(index - 1) * 1.2, index % 2 === 0 ? 1.4 : -1.2, z]} rotation={[1.14, 0.1, index * 0.8]}>
          <mesh>
            <torusGeometry args={[3.2, 0.018, 8, 96]} />
            <meshBasicMaterial color={index === 1 ? "#ae8dff" : "#62dfff"} transparent opacity={0.36} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 3]}>
            <torusGeometry args={[2.72, 0.009, 6, 80]} />
            <meshBasicMaterial color="#f25d9b" transparent opacity={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ZonePortals() {
  const activeRoute = useJourneySceneStore((state) => state.routeIndex);
  const traveling = useJourneySceneStore((state) => state.traveling);

  return (
    <group>
      {Array.from({ length: routeCount }, (_, index) => {
        const angle = routeAngleFor(index) + Math.PI;
        const active = index === activeRoute;
        return (
          <group
            key={index}
            position={[Math.sin(angle) * 12.5, 0, Math.cos(angle) * 12.5]}
            rotation={[0, angle + Math.PI, 0]}
          >
            <mesh position={[0, 2, 0]}>
              <torusGeometry args={[1.72, 0.075, 10, 64]} />
              <meshPhysicalMaterial
                color={active ? "#a5efff" : "#27465c"}
                emissive={active ? "#24c9ff" : "#0a2840"}
                emissiveIntensity={active ? (traveling ? 1.4 : 0.85) : 0.18}
                metalness={0.54}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, 2, -0.02]}>
              <planeGeometry args={[3.2, 4.1]} />
              <meshBasicMaterial
                color={active ? "#26a9db" : "#0b2436"}
                transparent
                opacity={active ? (traveling ? 0.2 : 0.12) : 0.055}
                depthWrite={false}
              />
            </mesh>
            {[-1.95, 1.95].map((x) => (
              <mesh key={x} position={[x, 2, 0]}>
                <boxGeometry args={[0.16, 4.4, 0.22]} />
                <meshStandardMaterial
                  color={active ? "#66dcff" : "#18364b"}
                  emissive={active ? "#1396c4" : "#081c2e"}
                  emissiveIntensity={active ? 0.7 : 0.12}
                  metalness={0.72}
                  roughness={0.28}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[4.2, 0.12, 1.1]} />
              <meshStandardMaterial
                color="#0b1c2a"
                emissive={active ? "#178bb1" : "#06121c"}
                emissiveIntensity={active ? 0.55 : 0.08}
                metalness={0.78}
                roughness={0.3}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function IceWorldCanvas() {
  return (
    <Canvas
      camera={{ position: [0, 0, 9], fov: 64, near: 0.1, far: 120 }}
      dpr={[1, 1.2]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      performance={{ min: 0.65 }}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <ambientLight intensity={0.74} />
      <hemisphereLight args={["#bfefff", "#101827", 1.15]} />
      <directionalLight position={[4, 5, 6]} color="#e5f9ff" intensity={2.2} />
      <pointLight position={[-4, 2, 0]} color="#2bbdff" intensity={8} distance={18} />
      <pointLight position={[4, -2, -8]} color="#915bff" intensity={5} distance={16} />
      <fog attach="fog" args={["#07101b", 12, 42]} />
      <WorldArchitecture />
      <WorldGates />
      <ZonePortals />
      <CrystalMascot />
    </Canvas>
  );
}

function WorldArchitecture() {
  return (
    <group>
      <mesh position={[0, -0.12, -34]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 96]} />
        <meshStandardMaterial color="#07111b" metalness={0.76} roughness={0.28} />
      </mesh>
      <gridHelper args={[96, 48, "#2389aa", "#102534"]} position={[0, -0.1, -34]} />
      <mesh position={[0, 10, -34]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[32, 96]} />
        <meshStandardMaterial color="#091724" metalness={0.42} roughness={0.5} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 15, 5, -34]}>
          <mesh>
            <boxGeometry args={[0.8, 10, 96]} />
            <meshStandardMaterial color="#0b1c2a" metalness={0.74} roughness={0.3} />
          </mesh>
          <mesh position={[-side * 0.46, 0, 0]}>
            <boxGeometry args={[0.06, 9.5, 96]} />
            <meshBasicMaterial color="#35cfff" />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 9 }, (_, index) => {
        const z = 7 - index * 11;
        return (
          <group key={z}>
            {[-12.6, 12.6].map((x) => (
              <group key={x} position={[x, 4.7, z]}>
                <mesh castShadow>
                  <boxGeometry args={[1.5, 9.4, 1.5]} />
                  <meshPhysicalMaterial
                    color="#31536b"
                    emissive="#0b3550"
                    emissiveIntensity={0.28}
                    metalness={0.38}
                    roughness={0.2}
                    transmission={0.28}
                    thickness={1.2}
                  />
                </mesh>
                <mesh position={[0, 0, 0.77]}>
                  <boxGeometry args={[0.08, 8.8, 0.04]} />
                  <meshBasicMaterial color="#72e4ff" />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 8.2, z]}>
              <boxGeometry args={[26, 0.22, 0.32]} />
              <meshStandardMaterial color="#1a3549" emissive="#1a9bc4" emissiveIntensity={0.65} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.015, -34]}>
        <boxGeometry args={[0.08, 0.025, 96]} />
        <meshBasicMaterial color="#48d9ff" />
      </mesh>
      {[-5.5, 5.5].map((x) => (
        <mesh key={x} position={[x, 0.015, -34]}>
          <boxGeometry args={[0.035, 0.025, 96]} />
          <meshBasicMaterial color="#1d8bb1" />
        </mesh>
      ))}
    </group>
  );
}
