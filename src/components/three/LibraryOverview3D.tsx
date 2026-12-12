"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import gsap from "gsap";
import { LibraryZone } from "@/data/library";

interface SeatVisualNodes {
  seatMesh: THREE.Mesh;
  backMesh: THREE.Mesh;
  padMesh: THREE.Mesh;
  x: number;
  z: number;
}

interface LibraryOverview3DProps {
  activeZone: LibraryZone;
  autoOrbit: boolean;
  nightFocus: boolean;
  showGrid: boolean;
  bookedSeatIds?: Set<string>;
  maintenanceSeatIds?: Set<string>;
  selectedSeatId?: string | null;
  onSelectSeat?: (seatId: string) => void;
  onHoverSeat?: (seatId: string | null) => void;
}

export function LibraryOverview3D({
  activeZone,
  autoOrbit,
  nightFocus,
  showGrid,
  bookedSeatIds,
  maintenanceSeatIds,
  selectedSeatId = null,
  onSelectSeat,
  onHoverSeat,
}: LibraryOverview3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const lampMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const seatNodesRef = useRef<Map<string, SeatVisualNodes>>(new Map());
  const seatMaterialsRef = useRef<{
    freeSeat: THREE.MeshPhongMaterial;
    freeBack: THREE.MeshPhongMaterial;
    freePad: THREE.MeshBasicMaterial;
    bookedSeat: THREE.MeshPhongMaterial;
    bookedBack: THREE.MeshPhongMaterial;
    bookedPad: THREE.MeshBasicMaterial;
    maintenanceSeat: THREE.MeshPhongMaterial;
    maintenanceBack: THREE.MeshPhongMaterial;
    maintenancePad: THREE.MeshBasicMaterial;
    selectedSeat: THREE.MeshPhongMaterial;
    selectedBack: THREE.MeshPhongMaterial;
    selectedPad: THREE.MeshBasicMaterial;
    hoveredSeat: THREE.MeshPhongMaterial;
    hoveredBack: THREE.MeshPhongMaterial;
  } | null>(null);
  const selectionRingRef = useRef<THREE.Mesh | null>(null);

  const autoOrbitRef = useRef(autoOrbit);
  const hoveredSeatIdRef = useRef<string | null>(null);
  const bookedSeatIdsRef = useRef<Set<string>>(bookedSeatIds ?? new Set());
  const maintenanceSeatIdsRef = useRef<Set<string>>(
    maintenanceSeatIds ?? new Set()
  );
  const selectedSeatIdRef = useRef<string | null>(selectedSeatId);
  const onSelectSeatRef = useRef(onSelectSeat);
  const onHoverSeatRef = useRef(onHoverSeat);

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  useEffect(() => {
    onSelectSeatRef.current = onSelectSeat;
  }, [onSelectSeat]);

  useEffect(() => {
    onHoverSeatRef.current = onHoverSeat;
  }, [onHoverSeat]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x15130e, 0.014);

    const camera = new THREE.PerspectiveCamera(
      width < 640 ? 54 : 45,
      width / height,
      0.1,
      120
    );
    camera.position.set(...activeZone.cameraPos);
    cameraRef.current = camera;

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minDistance = 5;
    controls.maxDistance = 32;
    controls.target.set(...activeZone.targetPos);
    controls.autoRotate = autoOrbitRef.current;
    controls.autoRotateSpeed = 0.55;
    controlsRef.current = controls;

    // Studio Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(10, 18, 12);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight1 = new THREE.PointLight(0xffffff, 2.0, 35);
    rimLight1.position.set(-8, 6, -6);
    scene.add(rimLight1);

    const rimLight2 = new THREE.PointLight(0xd4d4d4, 1.8, 35);
    rimLight2.position.set(8, 5, 8);
    scene.add(rimLight2);

    const disposables: { dispose: () => void }[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T) => {
      disposables.push(m);
      return m;
    };

    // Light white porcelain floor tiles
    const floorMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xf3f4f6,
        emissive: 0x3a3a3c,
        specular: 0xffffff,
        shininess: 45,
      })
    );
    const wallMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xffffff,
        emissive: 0x383838,
        specular: 0xffffff,
        transparent: true,
        opacity: 0.92,
      })
    );
    const wallEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x262626,
        transparent: true,
        opacity: 0.65,
      })
    );
    const floorEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x525252,
        transparent: true,
        opacity: 0.65,
      })
    );
    // Creamy white surface where students study
    const tableMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xf5efe6,
        emissive: 0x262118,
        specular: 0xffffff,
        shininess: 40,
      })
    );
    // Light purple top cap on tables
    const purpleTopMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xd8b4fe,
        emissive: 0x3b245e,
        specular: 0xffffff,
        shininess: 55,
      })
    );
    const dividerMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x454545,
        emissive: 0x141414,
      })
    );
    const chairMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x141414,
        specular: 0x808080,
      })
    );
    const chairBackMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x303030,
        specular: 0xa3a3a3,
      })
    );
    const counterMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xe5e5e5,
        emissive: 0x1a1a1a,
        specular: 0xffffff,
        shininess: 70,
      })
    );
    const lampMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe5e5e5 })
    );
    lampMatRef.current = lampMat;

    const doorFrameMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x262626,
        emissive: 0x0a0a0a,
      })
    );
    const doorLeafMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xd4d4d4,
        emissive: 0x222222,
        transparent: true,
        opacity: 0.92,
      })
    );
    const fixtureMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xf5f5f5,
        specular: 0xffffff,
        shininess: 85,
      })
    );

    // Seat Status Materials (Free, Booked, Selected, Hovered)
    const seatMats = {
      freeSeat: chairMat,
      freeBack: chairBackMat,
      freePad: trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xd4d4d4,
          transparent: true,
          opacity: 0.45,
        })
      ),
      bookedSeat: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xc4b5fd,
          emissive: 0x3b245e,
          specular: 0xffffff,
          shininess: 65,
        })
      ),
      bookedBack: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xd8b4fe,
          emissive: 0x4c1d95,
          specular: 0xffffff,
          shininess: 65,
        })
      ),
      bookedPad: trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xc4b5fd,
        })
      ),
      maintenanceSeat: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xfbbf24,
          emissive: 0x78350f,
          specular: 0xffffff,
          shininess: 40,
        })
      ),
      maintenanceBack: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xf59e0b,
          emissive: 0x78350f,
          specular: 0xffffff,
          shininess: 40,
        })
      ),
      maintenancePad: trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
        })
      ),
      selectedSeat: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xffffff,
          emissive: 0x525252,
          specular: 0xffffff,
          shininess: 90,
        })
      ),
      selectedBack: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0xf5f5f5,
          emissive: 0x404040,
          specular: 0xffffff,
          shininess: 90,
        })
      ),
      selectedPad: trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x171717,
        })
      ),
      hoveredSeat: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0x525252,
          emissive: 0x1f1f1f,
          specular: 0xffffff,
        })
      ),
      hoveredBack: trackMat(
        new THREE.MeshPhongMaterial({
          color: 0x737373,
          emissive: 0x262626,
          specular: 0xffffff,
        })
      ),
    };
    seatMaterialsRef.current = seatMats;

    // Selection Ring underneath selected chair
    const selRingGeo = trackGeo(new THREE.RingGeometry(0.38, 0.5, 28));
    const selRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x171717,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    const selectionRing = new THREE.Mesh(selRingGeo, selRingMat);
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.set(0, 0.03, 0);
    selectionRing.visible = false;
    scene.add(selectionRing);
    selectionRingRef.current = selectionRing;

    // =========================================================================
    // 1. ROOM SHELL:
    //    Main Hall: X: -6.8..+6.8 (13.6), Z: -9.1..+12.2 (21.3)
    //    Left-Side Single Bathroom Extension: X: -6.8..-2.1 (4.7), Z: -12.3..-9.1 (3.2)
    // =========================================================================
    const mainFloorGeo = trackGeo(new THREE.BoxGeometry(13.6, 0.28, 21.3));
    const mainFloor = new THREE.Mesh(mainFloorGeo, floorMat);
    mainFloor.position.set(0, -0.14, 1.55);
    mainFloor.add(
      new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(mainFloorGeo)),
        floorEdgeMat
      )
    );
    scene.add(mainFloor);

    const bathSlabGeo = trackGeo(new THREE.BoxGeometry(4.7, 0.28, 3.2));
    const bathSlab = new THREE.Mesh(bathSlabGeo, floorMat);
    bathSlab.position.set(-4.45, -0.14, -10.7);
    bathSlab.add(
      new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(bathSlabGeo)),
        floorEdgeMat
      )
    );
    scene.add(bathSlab);

    // Architectural Outer Grid
    const grid = new THREE.GridHelper(28, 28, 0x383838, 0x181818);
    grid.position.y = -0.02;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    // Interior Light-White Floor Tile Grout Lines (1m x 1m square tiles)
    const tileVertices: number[] = [];
    for (let x = -6; x <= 6; x += 1) {
      const zMin = x <= -2 ? -12.1 : -9.0;
      tileVertices.push(x, 0.008, zMin, x, 0.008, 12.1);
    }
    for (let z = -12; z <= 12; z += 1) {
      const xMax = z < -9 ? -2.2 : 6.64;
      tileVertices.push(-6.64, 0.008, z, xMax, 0.008, z);
    }
    const tileGroutGeo = trackGeo(new THREE.BufferGeometry());
    tileGroutGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(tileVertices, 3)
    );
    const tileGroutMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xc5c9d2,
        transparent: true,
        opacity: 0.78,
      })
    );
    scene.add(new THREE.LineSegments(tileGroutGeo, tileGroutMat));

    // Central Aisle Guide Strip
    const aisleGeo = trackGeo(new THREE.PlaneGeometry(1.9, 21.0));
    const aisleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd8dce3,
        transparent: true,
        opacity: 0.32,
      })
    );
    const aisle = new THREE.Mesh(aisleGeo, aisleMat);
    aisle.rotation.x = -Math.PI / 2;
    aisle.position.set(-2.4, 0.015, 1.55);
    scene.add(aisle);

    // Back Gate Corridor Guide Strip between Row 5 (-2.5) and Row 6 (-7.2)
    const backCorridorGeo = trackGeo(new THREE.PlaneGeometry(8.4, 1.4));
    const backCorridor = new THREE.Mesh(backCorridorGeo, aisleMat);
    backCorridor.rotation.x = -Math.PI / 2;
    backCorridor.position.set(2.5, 0.016, -4.95);
    scene.add(backCorridor);

    const addWallSegment = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number
    ) => {
      const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(x, y, z);
      const edge = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(geo)),
        wallEdgeMat
      );
      mesh.add(edge);
      scene.add(mesh);
    };

    // Left Wall
    addWallSegment(0.16, 2.3, 24.34, -6.72, 1.15, -0.05);

    // Right Wall with Back Gate opening at z = -4.95 (gap -5.7 to -4.2)
    addWallSegment(0.16, 2.3, 16.32, 6.72, 1.15, 3.96);
    addWallSegment(0.16, 2.3, 3.42, 6.72, 1.15, -7.41);
    addWallSegment(0.16, 0.35, 1.5, 6.72, 2.12, -4.95);

    // Front Entry Wall with Main Door
    addWallSegment(3.42, 2.3, 0.16, -5.01, 1.15, 12.12);
    addWallSegment(8.22, 2.3, 0.16, 2.61, 1.15, 12.12);
    addWallSegment(1.8, 0.35, 0.16, -2.4, 2.12, 12.12);

    // Rear Hall Wall on Right Side
    addWallSegment(8.9, 2.3, 0.16, 2.27, 1.15, -9.04);

    const createDoor = (
      x: number,
      z: number,
      rotY: number,
      widthDoor: number,
      openAngle: number
    ) => {
      const doorGroup = new THREE.Group();
      doorGroup.position.set(x, 0, z);
      doorGroup.rotation.y = rotY;

      const jambGeo = trackGeo(new THREE.BoxGeometry(0.1, 2.0, 0.2));
      const leftJamb = new THREE.Mesh(jambGeo, doorFrameMat);
      leftJamb.position.set(-widthDoor / 2, 1.0, 0);
      doorGroup.add(leftJamb);

      const rightJamb = new THREE.Mesh(jambGeo, doorFrameMat);
      rightJamb.position.set(widthDoor / 2, 1.0, 0);
      doorGroup.add(rightJamb);

      const threshGeo = trackGeo(new THREE.BoxGeometry(widthDoor, 0.04, 0.22));
      const thresh = new THREE.Mesh(threshGeo, doorFrameMat);
      thresh.position.set(0, 0.02, 0);
      doorGroup.add(thresh);

      const pivot = new THREE.Group();
      pivot.position.set(-widthDoor / 2 + 0.05, 0, 0);
      pivot.rotation.y = openAngle;

      const leafGeo = trackGeo(new THREE.BoxGeometry(widthDoor - 0.1, 1.95, 0.06));
      const leaf = new THREE.Mesh(leafGeo, doorLeafMat);
      leaf.position.set((widthDoor - 0.1) / 2, 0.975, 0);
      pivot.add(leaf);

      const handleGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.12));
      const handle = new THREE.Mesh(handleGeo, chairMat);
      handle.position.set(widthDoor - 0.28, 0.95, 0);
      pivot.add(handle);

      doorGroup.add(pivot);
      scene.add(doorGroup);
    };

    // DOOR 1: Main Entrance Door
    createDoor(-2.4, 12.12, 0, 1.75, -Math.PI / 3.4);

    // DOOR 2: Back Gate between Row 5 (2nd-to-last) and Row 6 (last)
    createDoor(6.72, -4.95, Math.PI / 2, 1.45, Math.PI / 3.5);

    // =========================================================================
    // 2. ON ENTERING (FRONT LEFT): BILLING COUNTER
    // =========================================================================
    const billingGroup = new THREE.Group();
    const mainCounterGeo = trackGeo(new THREE.BoxGeometry(0.75, 1.05, 3.8));
    const mainCounter = new THREE.Mesh(mainCounterGeo, counterMat);
    mainCounter.position.set(-4.65, 0.525, 9.4);
    billingGroup.add(mainCounter);

    const returnCounterGeo = trackGeo(new THREE.BoxGeometry(2.15, 1.05, 0.72));
    const returnCounter = new THREE.Mesh(returnCounterGeo, counterMat);
    returnCounter.position.set(-5.55, 0.525, 11.15);
    billingGroup.add(returnCounter);

    const bridgeCounterGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.76, 0.75));
    const bridgeCounter = new THREE.Mesh(bridgeCounterGeo, tableMat);
    bridgeCounter.position.set(-5.55, 0.38, 7.65);
    billingGroup.add(bridgeCounter);

    const monitorGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.56));
    const monitor = new THREE.Mesh(monitorGeo, chairMat);
    monitor.position.set(-4.65, 1.25, 9.4);
    billingGroup.add(monitor);

    const screenGlowGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.28, 0.48));
    const screenGlow = new THREE.Mesh(screenGlowGeo, lampMat);
    screenGlow.position.set(-4.69, 1.25, 9.4);
    billingGroup.add(screenGlow);

    const staffSeat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.48, 0.08, 0.48)),
      chairMat
    );
    staffSeat.position.set(-5.55, 0.48, 9.4);
    billingGroup.add(staffSeat);

    const staffBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.52, 0.46)),
      chairBackMat
    );
    staffBack.position.set(-5.78, 0.74, 9.4);
    billingGroup.add(staffBack);

    scene.add(billingGroup);

    // Seat Raycasting Registry (45 Seats Total)
    const seatHitMeshes: THREE.Mesh[] = [];
    const seatNodes = new Map<string, SeatVisualNodes>();
    seatNodesRef.current = seatNodes;

    const registerSeat = (
      seatId: string,
      seatMesh: THREE.Mesh,
      backMesh: THREE.Mesh,
      padMesh: THREE.Mesh,
      worldX: number,
      worldZ: number
    ) => {
      seatMesh.userData = { seatId };
      backMesh.userData = { seatId };
      padMesh.userData = { seatId };
      seatHitMeshes.push(seatMesh, backMesh, padMesh);
      seatNodes.set(seatId, {
        seatMesh,
        backMesh,
        padMesh,
        x: worldX,
        z: worldZ,
      });
    };

    // =========================================================================
    // 3. LEFT SIDE: CONTINUOUS WALL DESK + 11 INTERACTIVE SEATS (35–45)
    //    45 Seats Total = 34 Right (1–34) + 11 Left (35–45)
    // =========================================================================
    const leftDeskLen = 16.25;
    const leftDeskCenterZ = -0.825;
    const leftDeskGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.08, leftDeskLen));
    const leftDesk = new THREE.Mesh(leftDeskGeo, tableMat);
    leftDesk.position.set(-6.18, 0.74, leftDeskCenterZ);
    scene.add(leftDesk);

    const leftLegGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.08));
    for (let z = 7.1; z >= -8.7; z -= 2.6) {
      const leg = new THREE.Mesh(leftLegGeo, dividerMat);
      leg.position.set(-5.76, 0.36, z);
      scene.add(leg);
    }

    const leftWallCapGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.06, leftDeskLen));
    const leftWallCap = new THREE.Mesh(leftWallCapGeo, purpleTopMat);
    leftWallCap.position.set(-6.52, 1.15, leftDeskCenterZ);
    scene.add(leftWallCap);

    const wallDividerGeo = trackGeo(new THREE.BoxGeometry(0.88, 0.36, 0.04));
    const wallDividerCapGeo = trackGeo(new THREE.BoxGeometry(0.88, 0.05, 0.06));
    const wallChairSeatGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.08, 0.42));
    const wallChairBackGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.44, 0.4));
    const wallLampGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.1));
    const wallPadGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.02, 0.52));

    const leftSeatCount = 11;
    for (let i = 0; i < leftSeatCount; i++) {
      const zPos = 6.5 - i * 1.46; // 6.5 down to -8.1 (Seats 35..45)
      const seatId = String(35 + i);

      const seat = new THREE.Mesh(wallChairSeatGeo, seatMats.freeSeat);
      seat.position.set(-5.3, 0.44, zPos);
      scene.add(seat);

      const back = new THREE.Mesh(wallChairBackGeo, seatMats.freeBack);
      back.position.set(-5.08, 0.66, zPos);
      scene.add(back);

      const pad = new THREE.Mesh(wallPadGeo, seatMats.freePad);
      pad.position.set(-6.12, 0.79, zPos);
      scene.add(pad);

      const lamp = new THREE.Mesh(wallLampGeo, lampMat);
      lamp.position.set(-6.44, 0.96, zPos);
      scene.add(lamp);

      registerSeat(seatId, seat, back, pad, -5.25, zPos);

      if (i < leftSeatCount - 1) {
        const midZ = zPos - 0.73;
        const div = new THREE.Mesh(wallDividerGeo, dividerMat);
        div.position.set(-6.18, 0.94, midZ);
        scene.add(div);

        const divCap = new THREE.Mesh(wallDividerCapGeo, purpleTopMat);
        divCap.position.set(-6.18, 1.145, midZ);
        scene.add(divCap);
      }
    }

    // =========================================================================
    // 4. RIGHT SIDE: 6 ROWS STICKING TO RIGHT WALL (SEATS 1–34)
    //    Row 1 (front of main door): 2+2 = 4 seats (1–4)
    //    Rows 2–6 (5 rows): 3+3 = 6 seats each (5–34)
    // =========================================================================
    const seatGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.44));
    const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.44, 0.07));
    const deskLampGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.08));
    const deskPadGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.02, 0.34));
    const legPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.08));

    const createDoubleSidedTable = (
      centerX: number,
      centerZ: number,
      seatsPerSide: number,
      startSeatNumber: number
    ) => {
      const group = new THREE.Group();
      group.position.set(centerX, 0, centerZ);

      const seatSpacing = 1.25;
      const tableLength = seatsPerSide * seatSpacing + 0.35;
      const tableDepth = 1.32;

      const topGeo = trackGeo(new THREE.BoxGeometry(tableLength, 0.08, tableDepth));
      const top = new THREE.Mesh(topGeo, tableMat);
      top.position.y = 0.74;
      group.add(top);

      const spineGeo = trackGeo(new THREE.BoxGeometry(tableLength - 0.1, 0.38, 0.05));
      const spine = new THREE.Mesh(spineGeo, dividerMat);
      spine.position.y = 0.95;
      group.add(spine);

      const purpleTopGeo = trackGeo(new THREE.BoxGeometry(tableLength + 0.02, 0.06, 0.3));
      const purpleTop = new THREE.Mesh(purpleTopGeo, purpleTopMat);
      purpleTop.position.y = 1.16;
      group.add(purpleTop);

      const lx = tableLength / 2 - 0.12;
      const lz = tableDepth / 2 - 0.12;
      [
        [-lx, -lz],
        [lx, -lz],
        [-lx, lz],
        [lx, lz],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(legPostGeo, dividerMat);
        post.position.set(px, 0.36, pz);
        group.add(post);
      });

      const sidePartGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.34, tableDepth - 0.08));
      const sidePartCapGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.05, tableDepth - 0.04));

      for (let s = 0; s < seatsPerSide; s++) {
        const offsetX = (s - (seatsPerSide - 1) / 2) * seatSpacing;

        // Front side (+Z, facing main door) -> startSeatNumber + s
        const frontSeatId = String(startSeatNumber + s);
        const seatS = new THREE.Mesh(seatGeo, seatMats.freeSeat);
        seatS.position.set(offsetX, 0.44, 0.96);
        group.add(seatS);

        const backS = new THREE.Mesh(seatBackGeo, seatMats.freeBack);
        backS.position.set(offsetX, 0.66, 1.15);
        group.add(backS);

        const padS = new THREE.Mesh(deskPadGeo, seatMats.freePad);
        padS.position.set(offsetX, 0.79, 0.38);
        group.add(padS);

        registerSeat(
          frontSeatId,
          seatS,
          backS,
          padS,
          centerX + offsetX,
          centerZ + 1.0
        );

        // Back side (-Z) -> startSeatNumber + seatsPerSide + s
        const backSeatId = String(startSeatNumber + seatsPerSide + s);
        const seatN = new THREE.Mesh(seatGeo, seatMats.freeSeat);
        seatN.position.set(offsetX, 0.44, -0.96);
        group.add(seatN);

        const backN = new THREE.Mesh(seatBackGeo, seatMats.freeBack);
        backN.position.set(offsetX, 0.66, -1.15);
        group.add(backN);

        const padN = new THREE.Mesh(deskPadGeo, seatMats.freePad);
        padN.position.set(offsetX, 0.79, -0.38);
        group.add(padN);

        registerSeat(
          backSeatId,
          seatN,
          backN,
          padN,
          centerX + offsetX,
          centerZ - 1.0
        );

        const lampN = new THREE.Mesh(deskLampGeo, lampMat);
        lampN.position.set(offsetX, 0.98, -0.18);
        group.add(lampN);

        const lampS = new THREE.Mesh(deskLampGeo, lampMat);
        lampS.position.set(offsetX, 0.98, 0.18);
        group.add(lampS);

        if (s < seatsPerSide - 1) {
          const part = new THREE.Mesh(sidePartGeo, dividerMat);
          part.position.set(offsetX + seatSpacing / 2, 0.93, 0);
          group.add(part);

          const partCap = new THREE.Mesh(sidePartCapGeo, purpleTopMat);
          partCap.position.set(offsetX + seatSpacing / 2, 1.125, 0);
          group.add(partCap);
        }
      }

      scene.add(group);
    };

    // Row 1 (right front of main door): Seats 1–4 (2+2)
    createDoubleSidedTable(5.215, 9.8, 2, 1);

    // Rows 2–6 (5 rows): Seats 5–34 (3+3 = 6 seats each); Back Gate (-4.95) sits between Row 5 (-2.5) and Row 6 (-7.2)
    const otherFiveRowsZ = [6.6, 3.6, 0.6, -2.5, -7.2];
    otherFiveRowsZ.forEach((zPos, idx) => {
      createDoubleSidedTable(4.59, zPos, 3, 5 + idx * 6);
    });

    // =========================================================================
    // 5. SINGLE BATHROOM AT LEFT SIDE
    // =========================================================================
    addWallSegment(2.62, 2.3, 0.16, -5.41, 1.15, -9.04);
    addWallSegment(0.52, 2.3, 0.16, -2.44, 1.15, -9.04);
    addWallSegment(1.4, 0.35, 0.16, -3.4, 2.12, -9.04);

    addWallSegment(0.16, 2.3, 3.18, -2.18, 1.15, -10.63);
    addWallSegment(4.7, 2.3, 0.16, -4.45, 1.15, -12.22);

    createDoor(-3.4, -9.04, 0, 1.35, -Math.PI / 3.2);

    const bathFloorGeo = trackGeo(new THREE.PlaneGeometry(4.3, 3.0));
    const bathFloorMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd4d8e0,
        transparent: true,
        opacity: 0.36,
      })
    );
    const bathFloor = new THREE.Mesh(bathFloorGeo, bathFloorMat);
    bathFloor.rotation.x = -Math.PI / 2;
    bathFloor.position.set(-4.45, 0.02, -10.65);
    scene.add(bathFloor);

    // Hand Wash Basin on Left Wall
    const basinCounterGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.72));
    const basinCounter = new THREE.Mesh(basinCounterGeo, counterMat);
    basinCounter.position.set(-6.38, 0.82, -9.85);
    scene.add(basinCounter);

    const basinBowlGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.15, 0.14, 18));
    const basinBowl = new THREE.Mesh(basinBowlGeo, chairMat);
    basinBowl.position.set(-6.34, 0.9, -9.85);
    scene.add(basinBowl);

    const faucetStemGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.16, 0.06));
    const faucetStem = new THREE.Mesh(faucetStemGeo, fixtureMat);
    faucetStem.position.set(-6.58, 0.96, -9.85);
    scene.add(faucetStem);

    const faucetSpoutGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.04));
    const faucetSpout = new THREE.Mesh(faucetSpoutGeo, fixtureMat);
    faucetSpout.position.set(-6.5, 1.03, -9.85);
    scene.add(faucetSpout);

    const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.65, 0.62));
    const mirror = new THREE.Mesh(mirrorGeo, lampMat);
    mirror.position.set(-6.62, 1.42, -9.85);
    scene.add(mirror);

    // Chair Toilet Seat
    const toiletGroup = new THREE.Group();
    toiletGroup.position.set(-5.7, 0, -11.65);

    const pedestalGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.15, 0.38, 16));
    const pedestal = new THREE.Mesh(pedestalGeo, fixtureMat);
    pedestal.position.set(0, 0.19, 0.12);
    toiletGroup.add(pedestal);

    const bowlRimGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.19, 0.12, 18));
    const bowlRim = new THREE.Mesh(bowlRimGeo, fixtureMat);
    bowlRim.position.set(0, 0.42, 0.12);
    toiletGroup.add(bowlRim);

    const seatRingGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.04, 10, 24));
    const seatRing = new THREE.Mesh(seatRingGeo, chairMat);
    seatRing.rotation.x = Math.PI / 2;
    seatRing.position.set(0, 0.49, 0.12);
    toiletGroup.add(seatRing);

    const tankGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.22));
    const tank = new THREE.Mesh(tankGeo, fixtureMat);
    tank.position.set(0, 0.62, -0.2);
    toiletGroup.add(tank);

    scene.add(toiletGroup);

    // =========================================================================
    // 5B. TWO SPLIT AC UNITS ON WHITE SIDE WALLS
    // =========================================================================
    const acBodyGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.34, 1.7));
    const acVentGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.08, 1.48));
    const acBodyEdgeGeo = trackGeo(new THREE.EdgesGeometry(acBodyGeo));

    const createACUnit = (
      x: number,
      y: number,
      z: number,
      facingRight: boolean
    ) => {
      const acGroup = new THREE.Group();
      acGroup.position.set(x, y, z);

      const body = new THREE.Mesh(acBodyGeo, counterMat);
      body.add(new THREE.LineSegments(acBodyEdgeGeo, wallEdgeMat));
      acGroup.add(body);

      const vent = new THREE.Mesh(acVentGeo, chairMat);
      vent.position.set(facingRight ? 0.14 : -0.14, -0.1, 0);
      acGroup.add(vent);

      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.03, 0.03, 0.24)),
        lampMat
      );
      strip.position.set(facingRight ? 0.155 : -0.155, 0.06, 0.56);
      acGroup.add(strip);

      scene.add(acGroup);
    };

    createACUnit(-6.49, 1.92, -0.5, true);
    createACUnit(6.49, 1.92, 5.6, false);

    // Helper to apply seat materials based on current state
    const applySeatVisuals = () => {
      const booked = bookedSeatIdsRef.current;
      const maint = maintenanceSeatIdsRef.current;
      const selected = selectedSeatIdRef.current;
      const hovered = hoveredSeatIdRef.current;

      seatNodes.forEach((nodes, id) => {
        const isSelected = id === selected;
        const isMaint = maint.has(id);
        const isBooked = booked.has(id);
        const isHovered = id === hovered;

        if (isSelected) {
          nodes.seatMesh.material = seatMats.selectedSeat;
          nodes.backMesh.material = seatMats.selectedBack;
          nodes.padMesh.material = seatMats.selectedPad;
        } else if (isMaint) {
          nodes.seatMesh.material = seatMats.maintenanceSeat;
          nodes.backMesh.material = seatMats.maintenanceBack;
          nodes.padMesh.material = seatMats.maintenancePad;
        } else if (isBooked) {
          nodes.seatMesh.material = seatMats.bookedSeat;
          nodes.backMesh.material = seatMats.bookedBack;
          nodes.padMesh.material = seatMats.bookedPad;
        } else if (isHovered) {
          nodes.seatMesh.material = seatMats.hoveredSeat;
          nodes.backMesh.material = seatMats.hoveredBack;
          nodes.padMesh.material = seatMats.freePad;
        } else {
          nodes.seatMesh.material = seatMats.freeSeat;
          nodes.backMesh.material = seatMats.freeBack;
          nodes.padMesh.material = seatMats.freePad;
        }
      });

      if (selected && seatNodes.has(selected)) {
        const n = seatNodes.get(selected)!;
        selectionRing.visible = true;
        selectionRing.position.set(n.x, 0.03, n.z);
      } else {
        selectionRing.visible = false;
      }
    };

    // Raycasting for 3D Seat Hover & Click-to-Select/Book
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitSeatId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(seatHitMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData?.seatId as string) ?? null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!onSelectSeatRef.current) return;
      const hitId = getHitSeatId(e.clientX, e.clientY);
      if (hitId !== hoveredSeatIdRef.current) {
        hoveredSeatIdRef.current = hitId;
        renderer.domElement.style.cursor = hitId ? "pointer" : "grab";
        onHoverSeatRef.current?.(hitId);
        applySeatVisuals();
      }
    };

    const handlePointerLeave = () => {
      if (hoveredSeatIdRef.current !== null) {
        hoveredSeatIdRef.current = null;
        renderer.domElement.style.cursor = "grab";
        onHoverSeatRef.current?.(null);
        applySeatVisuals();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!onSelectSeatRef.current) return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return;

      const hitId = getHitSeatId(e.clientX, e.clientY);
      if (hitId) {
        onSelectSeatRef.current(hitId);
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerleave", handlePointerLeave);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      camera.aspect = w / h;
      camera.fov = w < 640 ? 54 : 45;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    applySeatVisuals();

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.autoRotate = autoOrbitRef.current;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      seatNodesRef.current = new Map();
      seatMaterialsRef.current = null;
      selectionRingRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync seat visual states (Booked / Maintenance / Selected / Free) when props update
  useEffect(() => {
    bookedSeatIdsRef.current = bookedSeatIds ?? new Set();
    maintenanceSeatIdsRef.current = maintenanceSeatIds ?? new Set();
    selectedSeatIdRef.current = selectedSeatId;

    const mats = seatMaterialsRef.current;
    const nodesMap = seatNodesRef.current;
    const ring = selectionRingRef.current;
    if (!mats) return;

    nodesMap.forEach((nodes, id) => {
      const isSelected = id === selectedSeatId;
      const isMaint = maintenanceSeatIdsRef.current.has(id);
      const isBooked = bookedSeatIdsRef.current.has(id);
      const isHovered = id === hoveredSeatIdRef.current;

      if (isSelected) {
        nodes.seatMesh.material = mats.selectedSeat;
        nodes.backMesh.material = mats.selectedBack;
        nodes.padMesh.material = mats.selectedPad;
      } else if (isMaint) {
        nodes.seatMesh.material = mats.maintenanceSeat;
        nodes.backMesh.material = mats.maintenanceBack;
        nodes.padMesh.material = mats.maintenancePad;
      } else if (isBooked) {
        nodes.seatMesh.material = mats.bookedSeat;
        nodes.backMesh.material = mats.bookedBack;
        nodes.padMesh.material = mats.bookedPad;
      } else if (isHovered) {
        nodes.seatMesh.material = mats.hoveredSeat;
        nodes.backMesh.material = mats.hoveredBack;
        nodes.padMesh.material = mats.freePad;
      } else {
        nodes.seatMesh.material = mats.freeSeat;
        nodes.backMesh.material = mats.freeBack;
        nodes.padMesh.material = mats.freePad;
      }
    });

    if (ring) {
      if (selectedSeatId && nodesMap.has(selectedSeatId)) {
        const target = nodesMap.get(selectedSeatId)!;
        ring.visible = true;
        gsap.to(ring.position, {
          x: target.x,
          z: target.z,
          duration: 0.35,
          ease: "power2.out",
        });
      } else {
        ring.visible = false;
      }
    }
  }, [bookedSeatIds, maintenanceSeatIds, selectedSeatId]);

  // GSAP Camera Flight when activeZone changes
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const ctx = gsap.context(() => {
      gsap.to(camera.position, {
        x: activeZone.cameraPos[0],
        y: activeZone.cameraPos[1],
        z: activeZone.cameraPos[2],
        duration: 1.15,
        ease: "power3.inOut",
      });
      gsap.to(controls.target, {
        x: activeZone.targetPos[0],
        y: activeZone.targetPos[1],
        z: activeZone.targetPos[2],
        duration: 1.15,
        ease: "power3.inOut",
        onUpdate: () => controls.update(),
      });
    });

    return () => ctx.revert();
  }, [activeZone]);

  // Toggle Grid
  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // Toggle Night Focus Mode
  useEffect(() => {
    if (ambientLightRef.current && keyLightRef.current && lampMatRef.current) {
      gsap.to(ambientLightRef.current, {
        intensity: nightFocus ? 0.45 : 1.15,
        duration: 0.5,
      });
      gsap.to(keyLightRef.current, {
        intensity: nightFocus ? 0.5 : 1.45,
        duration: 0.5,
      });
      lampMatRef.current.color.setHex(nightFocus ? 0xffffff : 0xd4d4d4);
    }
  }, [nightFocus]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
      aria-label="Interactive 3D floor plan of Vidya Library with 45 bookable seats"
    />
  );
}
