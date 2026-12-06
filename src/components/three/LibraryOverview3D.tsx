"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import gsap from "gsap";
import { LIBRARY_ZONES, LibraryZone } from "@/data/library";

interface LibraryOverview3DProps {
  activeZone: LibraryZone;
  onSelectZone: (zoneId: LibraryZone["id"]) => void;
  autoOrbit: boolean;
  nightFocus: boolean;
  showGrid: boolean;
}

export function LibraryOverview3D({
  activeZone,
  onSelectZone,
  autoOrbit,
  nightFocus,
  showGrid,
}: LibraryOverview3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const lampMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const autoOrbitRef = useRef(autoOrbit);
  const onSelectZoneRef = useRef(onSelectZone);

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  useEffect(() => {
    onSelectZoneRef.current = onSelectZone;
  }, [onSelectZone]);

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
    scene.fog = new THREE.FogExp2(0x000000, 0.014);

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

    // Monochrome Studio Lighting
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

    // Disposable tracking
    const disposables: { dispose: () => void }[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T) => {
      disposables.push(m);
      return m;
    };

    // Shared Monochrome Materials
    const floorMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x0d0d0d,
        emissive: 0x040404,
        specular: 0x525252,
        shininess: 30,
      })
    );
    const wallMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x1a1a1a,
        emissive: 0x060606,
        specular: 0x737373,
        transparent: true,
        opacity: 0.72,
      })
    );
    const wallEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
      })
    );
    const tableMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x262626,
        specular: 0xd4d4d4,
        shininess: 45,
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
        color: 0xd4d4d4,
        emissive: 0x262626,
      })
    );
    const doorLeafMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xffffff,
        emissive: 0x1c1c1c,
        transparent: true,
        opacity: 0.88,
      })
    );
    const fixtureMat = trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xf5f5f5,
        specular: 0xffffff,
        shininess: 80,
      })
    );

    // =========================================================================
    // 1. ROOM SHELL: 13.6m (X: -6.8..+6.8) x 24.4m (Z: -12.2..+12.2)
    //    Entrance at +Z looking forward toward -Z.
    // =========================================================================
    const roomW = 13.6;
    const roomL = 24.4;
    const floorGeo = trackGeo(new THREE.BoxGeometry(roomW, 0.28, roomL));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.14;
    scene.add(floorMesh);

    const floorEdgeGeo = trackGeo(new THREE.EdgesGeometry(floorGeo));
    floorMesh.add(new THREE.LineSegments(floorEdgeGeo, wallEdgeMat));

    // Architectural Grid
    const grid = new THREE.GridHelper(28, 28, 0x404040, 0x171717);
    grid.position.y = 0.01;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    // Aisle Guide Strip (x = -2.6, running from Door 1 at +12 to End Bathroom at -8.8)
    const aisleGeo = trackGeo(new THREE.PlaneGeometry(1.9, 20.6));
    const aisleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.045,
      })
    );
    const aisle = new THREE.Mesh(aisleGeo, aisleMat);
    aisle.rotation.x = -Math.PI / 2;
    aisle.position.set(-2.4, 0.015, 1.7);
    scene.add(aisle);

    // Perimeter Walls (cutaway height 2.3 for clear 3D interior visibility)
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

    // Left Wall (continuous from front +12.1 to back -12.1)
    addWallSegment(0.16, 2.3, roomL, -6.72, 1.15, 0);
    // Back Wall (behind End Bathroom)
    addWallSegment(roomW, 2.3, 0.16, 0, 1.15, -12.12);

    // Right Wall with Door 2 opening near z = -6.8 (gap from z=-7.6 to z=-6.0)
    // Segment A: front +12.1 to -6.0 (length 18.1, center +3.05)
    addWallSegment(0.16, 2.3, 18.1, 6.72, 1.15, 3.05);
    // Segment B: -7.6 to -12.1 (length 4.5, center -9.85)
    addWallSegment(0.16, 2.3, 4.5, 6.72, 1.15, -9.85);
    // Lintel over Door 2
    addWallSegment(0.16, 0.35, 1.6, 6.72, 2.12, -6.8);

    // Front Entry Wall with Door 1 opening at aisle (x from -3.3 to -1.5, gap = 1.8)
    // Left front segment: -6.72 to -3.3 (len 3.42, center -5.01)
    addWallSegment(3.42, 2.3, 0.16, -5.01, 1.15, 12.12);
    // Right front segment: -1.5 to +6.72 (len 8.22, center +2.61)
    addWallSegment(8.22, 2.3, 0.16, 2.61, 1.15, 12.12);
    // Lintel over Door 1
    addWallSegment(1.8, 0.35, 0.16, -2.4, 2.12, 12.12);

    // Helper: Architectural Door Assembly (Frame + Ajar Leaf + Handle)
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

      // Jambs
      const jambGeo = trackGeo(new THREE.BoxGeometry(0.1, 2.0, 0.2));
      const leftJamb = new THREE.Mesh(jambGeo, doorFrameMat);
      leftJamb.position.set(-widthDoor / 2, 1.0, 0);
      doorGroup.add(leftJamb);

      const rightJamb = new THREE.Mesh(jambGeo, doorFrameMat);
      rightJamb.position.set(widthDoor / 2, 1.0, 0);
      doorGroup.add(rightJamb);

      // Door threshold strip
      const threshGeo = trackGeo(new THREE.BoxGeometry(widthDoor, 0.04, 0.22));
      const thresh = new THREE.Mesh(threshGeo, doorFrameMat);
      thresh.position.set(0, 0.02, 0);
      doorGroup.add(thresh);

      // Pivoting Door Leaf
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

    // DOOR 1: Main Entrance Door at Front Wall (x = -2.4, z = +12.12)
    createDoor(-2.4, 12.12, 0, 1.75, -Math.PI / 3.4);

    // DOOR 2: Second Room Door on Right Wall near Rear (x = +6.72, z = -6.8)
    createDoor(6.72, -6.8, Math.PI / 2, 1.55, Math.PI / 3.6);

    // =========================================================================
    // 2. ON ENTERING (FRONT LEFT): BILLING COUNTER
    //    Located at front-left touching left wall (x = -6.64 to -4.3, z = +7.4 to +11.4)
    // =========================================================================
    const billingGroup = new THREE.Group();
    // Main counter front/aisle L-desk
    const mainCounterGeo = trackGeo(new THREE.BoxGeometry(0.75, 1.05, 3.8));
    const mainCounter = new THREE.Mesh(mainCounterGeo, counterMat);
    mainCounter.position.set(-4.65, 0.525, 9.4);
    billingGroup.add(mainCounter);

    // Return wing connecting billing counter flush to the left wall
    const returnCounterGeo = trackGeo(new THREE.BoxGeometry(2.15, 1.05, 0.72));
    const returnCounter = new THREE.Mesh(returnCounterGeo, counterMat);
    returnCounter.position.set(-5.55, 0.525, 11.15);
    billingGroup.add(returnCounter);

    // Billing counter back bridge touching the left wall study desk at z = +7.5
    const bridgeCounterGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.76, 0.75));
    const bridgeCounter = new THREE.Mesh(bridgeCounterGeo, tableMat);
    bridgeCounter.position.set(-5.55, 0.38, 7.65);
    billingGroup.add(bridgeCounter);

    // POS Monitor & Keyboard on Billing Counter
    const monitorGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.56));
    const monitor = new THREE.Mesh(monitorGeo, chairMat);
    monitor.position.set(-4.65, 1.25, 9.4);
    billingGroup.add(monitor);

    const screenGlowGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.28, 0.48));
    const screenGlow = new THREE.Mesh(screenGlowGeo, lampMat);
    screenGlow.position.set(-4.69, 1.25, 9.4);
    billingGroup.add(screenGlow);

    // Billing Staff Chair behind counter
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

    // =========================================================================
    // 3. MOVING FORWARD (LEFT SIDE): CONTINUOUS WALL-ATTACHED STUDY DESK
    //    Touched with billing table (z = +7.3) along left wall all the way to
    //    the end bathroom partition (z = -8.7). Length = 16.0 units!
    // =========================================================================
    const leftDeskLen = 16.0;
    const leftDeskCenterZ = -0.7; // +7.3 down to -8.7
    const leftDeskGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.08, leftDeskLen));
    const leftDesk = new THREE.Mesh(leftDeskGeo, tableMat);
    leftDesk.position.set(-6.18, 0.74, leftDeskCenterZ);
    scene.add(leftDesk);

    // Left desk front fascia/support legs
    const leftLegGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.08));
    for (let z = 7.1; z >= -8.5; z -= 2.6) {
      const leg = new THREE.Mesh(leftLegGeo, dividerMat);
      leg.position.set(-5.76, 0.36, z);
      scene.add(leg);
    }

    // 10 Individual seats & dividers along the continuous left wall desk
    const wallDividerGeo = trackGeo(new THREE.BoxGeometry(0.88, 0.36, 0.04));
    const wallChairSeatGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.42));
    const wallChairBackGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.4));
    const wallLampGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.1));

    const leftSeatCount = 10;
    for (let i = 0; i < leftSeatCount; i++) {
      const zPos = 6.5 - i * 1.6;
      // Chair facing left wall (-X)
      const seat = new THREE.Mesh(wallChairSeatGeo, chairMat);
      seat.position.set(-5.32, 0.44, zPos);
      scene.add(seat);

      const back = new THREE.Mesh(wallChairBackGeo, chairBackMat);
      back.position.set(-5.11, 0.66, zPos);
      scene.add(back);

      // Desk lamp
      const lamp = new THREE.Mesh(wallLampGeo, lampMat);
      lamp.position.set(-6.44, 0.96, zPos);
      scene.add(lamp);

      // Partition between seats
      if (i < leftSeatCount - 1) {
        const div = new THREE.Mesh(wallDividerGeo, dividerMat);
        div.position.set(-6.18, 0.94, zPos - 0.8);
        scene.add(div);
      }
    }

    // =========================================================================
    // 4. HELPER FOR DOUBLE-SIDED SEATED TABLES (3+3 Entry Table & 6× 4+4 Columns)
    // =========================================================================
    const seatGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.07, 0.42));
    const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.06));
    const deskLampGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.08));
    const legPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.08));

    const createDoubleSidedTable = (
      centerX: number,
      centerZ: number,
      seatsPerSide: number
    ) => {
      const group = new THREE.Group();
      group.position.set(centerX, 0, centerZ);

      const seatSpacing = 1.25;
      const tableLength = seatsPerSide * seatSpacing + 0.35;
      const tableDepth = 1.32;

      // Tabletop
      const topGeo = trackGeo(new THREE.BoxGeometry(tableLength, 0.08, tableDepth));
      const top = new THREE.Mesh(topGeo, tableMat);
      top.position.y = 0.74;
      group.add(top);

      // Central privacy divider spine
      const spineGeo = trackGeo(new THREE.BoxGeometry(tableLength - 0.1, 0.38, 0.05));
      const spine = new THREE.Mesh(spineGeo, dividerMat);
      spine.position.y = 0.95;
      group.add(spine);

      // Table legs at 4 corners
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

      // Side partitions & Seats on BOTH sides (+Z and -Z)
      const sidePartGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.34, tableDepth - 0.08));

      for (let s = 0; s < seatsPerSide; s++) {
        const offsetX =
          (s - (seatsPerSide - 1) / 2) * seatSpacing;

        // North/Back side (-Z) chair facing +Z
        const seatN = new THREE.Mesh(seatGeo, chairMat);
        seatN.position.set(offsetX, 0.44, -0.96);
        group.add(seatN);

        const backN = new THREE.Mesh(seatBackGeo, chairBackMat);
        backN.position.set(offsetX, 0.66, -1.15);
        group.add(backN);

        // South/Front side (+Z) chair facing -Z
        const seatS = new THREE.Mesh(seatGeo, chairMat);
        seatS.position.set(offsetX, 0.44, 0.96);
        group.add(seatS);

        const backS = new THREE.Mesh(seatBackGeo, chairBackMat);
        backS.position.set(offsetX, 0.66, 1.15);
        group.add(backS);

        // Task lights on both sides
        const lampN = new THREE.Mesh(deskLampGeo, lampMat);
        lampN.position.set(offsetX, 0.98, -0.18);
        group.add(lampN);

        const lampS = new THREE.Mesh(deskLampGeo, lampMat);
        lampS.position.set(offsetX, 0.98, 0.18);
        group.add(lampS);

        // Seat divider between stations
        if (s < seatsPerSide - 1) {
          const part = new THREE.Mesh(sidePartGeo, dividerMat);
          part.position.set(offsetX + seatSpacing / 2, 0.93, 0);
          group.add(part);
        }
      }

      scene.add(group);
    };

    // ON ENTERING (FRONT RIGHT): 3-Seated Table, Both Sides 3 Seats (3 + 3 = 6)
    createDoubleSidedTable(2.3, 9.8, 3);

    // MOVING FORWARD (RIGHT SIDE): 6 Columns of Both-Side Tables (4 Seats Each Side)
    // Z positions cleanly spaced from +6.4 down to -6.6 (6 columns, gap = 2.6)
    const columnZPositions = [6.4, 3.8, 1.2, -1.4, -4.0, -6.6];
    columnZPositions.forEach((zPos) => {
      createDoubleSidedTable(2.3, zPos, 4);
    });

    // =========================================================================
    // 5. END BATHROOM (FAR -Z END: z = -8.8 to -12.1)
    // =========================================================================
    // Partition wall separating study hall from End Bathroom, with doorway at x = -2.4
    // Left partition segment: -6.72 to -3.2 (len 3.52, center -4.96)
    addWallSegment(3.52, 2.3, 0.14, -4.96, 1.15, -8.8);
    // Right partition segment: -1.6 to +6.72 (len 8.32, center +2.56)
    addWallSegment(8.32, 2.3, 0.14, 2.56, 1.15, -8.8);
    // Lintel over Bathroom Doorway
    addWallSegment(1.6, 0.35, 0.14, -2.4, 2.12, -8.8);

    // Bathroom floor subtle tile pad
    const bathFloorGeo = trackGeo(new THREE.PlaneGeometry(13.2, 3.1));
    const bathFloorMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.055,
      })
    );
    const bathFloor = new THREE.Mesh(bathFloorGeo, bathFloorMat);
    bathFloor.rotation.x = -Math.PI / 2;
    bathFloor.position.set(0, 0.02, -10.45);
    scene.add(bathFloor);

    // Bathroom Vanity Counter & Twin Washbasins (left side inside bathroom)
    const vanityGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.85, 0.72));
    const vanity = new THREE.Mesh(vanityGeo, counterMat);
    vanity.position.set(-4.8, 0.425, -11.55);
    scene.add(vanity);

    [-5.4, -4.2].forEach((bx) => {
      const basinGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 16));
      const basin = new THREE.Mesh(basinGeo, chairMat);
      basin.position.set(bx, 0.88, -11.55);
      scene.add(basin);
    });

    // 2 Enclosed Bathroom Stalls / Cubicles (right side inside bathroom)
    [1.6, 4.4].forEach((sx) => {
      // Stall divider walls
      addWallSegment(0.08, 1.9, 2.2, sx - 1.1, 0.95, -10.9);
      addWallSegment(0.08, 1.9, 2.2, sx + 1.1, 0.95, -10.9);
      addWallSegment(2.2, 1.9, 0.08, sx, 0.95, -9.82);

      // Fixture inside stall
      const bowlGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.45, 16));
      const bowl = new THREE.Mesh(bowlGeo, fixtureMat);
      bowl.position.set(sx, 0.225, -11.4);
      scene.add(bowl);

      const tankGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.45, 0.22));
      const tank = new THREE.Mesh(tankGeo, fixtureMat);
      tank.position.set(sx, 0.56, -11.82);
      scene.add(tank);
    });

    // =========================================================================
    // 6. INTERACTIVE CLICKABLE 3D ZONE BEACONS (MONOCHROME WHITE)
    // =========================================================================
    const markerGeo = trackGeo(new THREE.OctahedronGeometry(0.28, 0));
    const markerRingGeo = trackGeo(new THREE.TorusGeometry(0.44, 0.025, 10, 36));
    const clickableMeshes: THREE.Mesh[] = [];
    const markers: { mesh: THREE.Mesh; ring: THREE.Mesh; baseY: number }[] = [];

    LIBRARY_ZONES.forEach((zone) => {
      if (!zone.markerPos) return;
      const mMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
        })
      );
      const rMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xd4d4d4,
          transparent: true,
          opacity: 0.55,
        })
      );
      const marker = new THREE.Mesh(markerGeo, mMat);
      marker.position.set(...zone.markerPos);
      marker.userData = { zoneId: zone.id };
      scene.add(marker);
      clickableMeshes.push(marker);

      const ring = new THREE.Mesh(markerRingGeo, rMat);
      ring.position.set(...zone.markerPos);
      ring.rotation.x = Math.PI / 2;
      scene.add(ring);

      markers.push({ mesh: marker, ring, baseY: zone.markerPos[1] });
    });

    // Raycasting for clicking 3D beacons
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const zoneId = hits[0].object.userData?.zoneId as
          | LibraryZone["id"]
          | undefined;
        if (zoneId) {
          onSelectZoneRef.current(zoneId);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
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

    const clock = new THREE.Clock();
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      markers.forEach((m, idx) => {
        m.mesh.rotation.y = t * 1.1 + idx;
        m.mesh.position.y = m.baseY + Math.sin(t * 2 + idx) * 0.14;
        m.ring.position.y = m.mesh.position.y - 0.22;
        m.ring.scale.setScalar(1 + Math.sin(t * 2.5 + idx) * 0.12);
      });

      controls.autoRotate = autoOrbitRef.current;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Toggle Night Focus Mode (Monochrome brightness contrast)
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
      aria-label="Interactive 3D floor plan of Vidya Library"
    />
  );
}
