import { Wallet } from './economy';
import { updateAI } from './ai';
import { passiveKill, updatePassive } from './passives';
import { platformAt, platforms } from './types';
import { celebrateKill, keepPressure, shatter, updateShards, clearField, updateField } from './field';
import { clearArsenalEffects, disposeArsenalEffects, fireArsenal, updateArsenalEffects } from './arsenal';
import { addLandmarks, disposeExpansion, makeElite, onKill, resetExpansionForStage, updateExpansion } from './expansion';
import { preloadHeroModels } from './heroModels';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { sound } from './audio';
import { cgGameplayStart, cgGameplayStop, cgHappyTime, getCrazyGamesDeviceType } from './crazygames';
import {
  ACHIEVEMENTS,
  ARTIFACTS,
  BOSSES,
  BOSS_LIST,
  CHARACTERS,
  computeActiveSynergies,
  DIFFICULTY_MULT,
  ENEMY_ARCHETYPES,
  EVOLUTIONS,
  generateUpgradeChoices,
  getDailyChallengeInfo,
  getModeUnlockStatus,
  getMutatorCoinBonus,
  getXpForNextLevel,
  MAPS,
  MAP_LIST,
  MODE_INFO,
  pickRandomArtifact,
  RUN_LENGTH_SECONDS,
  WEAPONS,
} from './data';
import {
  buildArtifactModel,
  buildBossModel,
  buildChestModel,
  buildEnemyModel,
  buildPlayerModel,
  buildShrineModel,
  EnemyMeshBundle,
  PlayerRig,
} from './models';
import { createContactShadowTexture } from './textures';
import { setFresnelRimEnabled } from './graphics';
import { buildStylizedWorld, GrassInstanceData, NormalMapBinding, WorldObstacle } from './worldBuilder';
import {
  ActiveArtifactBuff,
  ActiveSynergyState,
  ActiveWeaponState,
  ARENA_OUTER_RADIUS,
  ArtifactId,
  BossId,
  CharacterId,
  DamageNumberEvent,
  EnemyType,
  EvolutionId,
  GameModeId,
  GamePhase,
  getArenaRadiusAtAngle,
  getTerrainHeightAt,
  HudSnapshot,
  IndicatorEvent,
  MapId,
  MutatorId,
  ShrineChoice,
  WorldLabelEvent,
  PLAY_RADIUS,
  PlayerStats,
  RunSummary,
  SaveData,
  TutorialHudState,
  UpgradeChoice,
  WeaponId,
} from './types';

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface EnemyEntity {
  id: number;
  type: EnemyType;
  bossId?: BossId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  gold: number;
  bundle: EnemyMeshBundle;
  hitFlash: number;
  freezeTimer: number;
  aiTimer: number;
  state: 'chase' | 'windup' | 'charge';
  chargeDirX: number;
  chargeDirZ: number;
  phase: number;
  animSeed: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  maxLife: number;
  pierce: number;
  fromEnemy: boolean;
  weaponId?: WeaponId;
  kind: 'bolt' | 'fire' | 'boomerang' | 'dagger' | 'flask' | 'enemy_orb' | 'turret_bolt' | 'wind' | 'sun_lance' | 'ice_spear' | 'ember';
  homing?: boolean;
  explosive?: boolean;
  returning?: boolean;
  hitIds: Set<number>;
  area?: number;
  evolved?: EvolutionId;
}

interface ZoneEntity {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
  kind: 'poison' | 'gravity' | 'meteor' | 'plague_vortex' | 'lava_hazard' | 'boss_slam';
  weaponId?: WeaponId;
  triggered?: boolean;
  extraMesh?: THREE.Mesh;
}

interface TurretEntity {
  group: THREE.Group;
  crystal: THREE.Mesh;
  x: number;
  z: number;
  life: number;
  fireTimer: number;
  damage: number;
  range: number;
  kind?: 'spirit' | 'tesla';
  area?: number;
}

interface GemEntity {
  mesh: THREE.Object3D;
  crystal?: THREE.Object3D;
  halo?: THREE.Mesh;
  x: number;
  z: number;
  value: number;
  kind: 'xp' | 'gold' | 'heal' | 'magnet';
  magnetized: boolean;
  bobSeed: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
}

interface SlashVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  expandTo: number;
  spin: number;
}

interface LineVfx {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ChestEntity {
  id: string;
  group: THREE.Group;
  lid: THREE.Group;
  beam: THREE.Mesh;
  x: number;
  z: number;
  free?: boolean;
  opened: boolean;
  openAnim: number;
}

interface ShrineEntity {
  id: string;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  fillDisc: THREE.Mesh;
  x: number;
  z: number;
  kind: 'heal' | 'damage' | 'magnet';
  progress: number;
  used: boolean;
}

interface PortalEntity {
  group: THREE.Group;
  vortex: THREE.Mesh;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  x: number;
  z: number;
  nextMapId: MapId;
}

interface ArtifactEntity {
  id: string;
  kind: ArtifactId;
  group: THREE.Group;
  core: THREE.Object3D;
  halo: THREE.Mesh;
  x: number;
  z: number;
  bobSeed: number;
  life: number;
}

interface OrbVisual {
  mesh: THREE.Mesh;
  weaponId: WeaponId;
  angleOffset: number;
  hitCooldowns: Map<number, number>;
}

interface LavaPatch {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Mesh;
  pulseOffset: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function hdrColor(hex: number, mult = 1.55): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(mult);
}

// Pre-allocated helpers for zero-GC texel-snapped sun shadow follow & instanced enemy shadows
const _sunDir = new THREE.Vector3(28, 26, 14).normalize();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _sunRight = new THREE.Vector3().crossVectors(_worldUp, _sunDir).normalize();
const _sunUp = new THREE.Vector3().crossVectors(_sunDir, _sunRight).normalize();
const _sunTarget = new THREE.Vector3();
const _shMat = new THREE.Matrix4();
const _shPos = new THREE.Vector3();
const _shQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 0.5);
const _shScale = new THREE.Vector3();
const MAX_ENEMY_SHADOWS = 220;
const SHADOW_FRUSTUM_HALF = 34;

export class StriderfallEngine {
  private container: HTMLElement;
  private onHud: (snapshot: HudSnapshot) => void;
  private onSaveChange: (save: SaveData) => void;
  private save: SaveData;

  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private handleCrazyGamesSdkReady = (): void => {
    const deviceType = getCrazyGamesDeviceType();
    if (!deviceType) return;
    const isMobile = deviceType !== 'desktop';
    if (isMobile === this.isMobileDevice) return;
    this.isMobileDevice = isMobile;
    this.applyQualitySettings();
  };
  private resizeObserver: ResizeObserver | null = null;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useBloom = false;
  private currentShadowMapSize = 1024;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private heroKeyLight: THREE.PointLight;
  private heroRimLight: THREE.PointLight;
  private shadowTex: THREE.CanvasTexture;

  private worldGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();
  private ambientParticles: THREE.Points | null = null;
  private skyDome: THREE.Mesh | null = null;
  private floatingProps: Array<{ obj: THREE.Object3D; baseY: number; phase: number; speed: number }> = [];
  private grassInst: THREE.InstancedMesh | null = null;
  private grassBases: GrassInstanceData[] = [];
  private normalBindings: NormalMapBinding[] = [];
  private lavaPatches: LavaPatch[] = [];
  private propObstacles: WorldObstacle[] = [];
  private obstacleGrid = new Map<number, WorldObstacle[]>();
  private obstacleCellSize = 12;
  private particleMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private enemyShadowInst!: THREE.InstancedMesh;

  // Shared geometries & materials for pooling/performance (compact, readable pickups distinct from scenery)
  private gemGeo = new THREE.OctahedronGeometry(0.24, 0);
  private gemCoreGeo = new THREE.OctahedronGeometry(0.11, 0);
  private gemHaloGeo = new THREE.RingGeometry(0.22, 0.34, 16);
  private gemBeamGeo = new THREE.CylinderGeometry(0.03, 0.08, 1.05, 6, 1, true);
  private coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10);
  private particleGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  private shadowGeo = new THREE.PlaneGeometry(1, 1);
  private shadowMat: THREE.MeshBasicMaterial;
  private projGeoSphere = new THREE.IcosahedronGeometry(0.34, 0);
  private projGeoDagger = new THREE.ConeGeometry(0.16, 0.95, 4);
  private projGeoBoomerang = new THREE.TorusGeometry(0.55, 0.11, 4, 8);
  private orbGeo = new THREE.OctahedronGeometry(0.42, 0);

  // Player state
  private playerRig!: PlayerRig;
  private playerShadow!: THREE.Mesh;
  private dashRing!: THREE.Mesh;
  private collectRing!: THREE.Mesh;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVx = 0;
  private playerVy = 0;
  private playerVz = 0;
  private playerFacingX = 0;
  private playerFacingZ = 1;
  private playerRotY = 0;
  private playerHitFlash = 0;
  private playerInvuln = 0;
  private dashTimer = 0;
  private dashCooldownTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 1;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpsUsed = 0;
  private peakAirHeight = 0;
  private prevGroundY = 0;
  private walkPhase = 0;
  private swingAnim = 0;
  private swingDur = 0.35;
  private bossTookDamage = false;

  private stats!: PlayerStats;
  private activeWeapons: ActiveWeaponState[] = [];
  private orbVisuals: OrbVisual[] = [];

  // Entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private zones: ZoneEntity[] = [];
  private turrets: TurretEntity[] = [];
  private gems: GemEntity[] = [];
  private particles: ParticleEntity[] = [];
  private slashes: SlashVfx[] = [];
  private lines: LineVfx[] = [];
  private beams: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];
  private chests: ChestEntity[] = [];
  private shrines: ShrineEntity[] = [];
  private artifacts: ArtifactEntity[] = [];
  private spatialGrid = new Map<number, EnemyEntity[]>();

  // Run state
  private phase: GamePhase = 'menu';
  private runTime = 0;
  private stageTime = 0;
  private targetTime: number | null = 600;
  private level = 1;
  private xp = 0;
  private xpToNext = 28;
  private levelUpQueue = 0;
  private currentChoices: UpgradeChoice[] = [];
  private rerollsLeft = 3;
  private banishesLeft = 2;
  private banishedKeys = new Set<string>();
  private activeSynergies: ActiveSynergyState[] = [];
  private activeArtifactBuffs = new Map<ArtifactId, number>();
  private overdriveCharge = 0; // 0..1
  private overdriveTimer = 0; // seconds remaining when surging
  private slipstreamTimer = 0; // seconds remaining after perfect dash-dodge
  private tutorialActive = false;
  private tutorialStep = 1;
  private tutorialMoveDist = 0;
  private tutorialDashed = false;
  private tutorialXpCount = 0;
  private tutorialUpgraded = false;
  private tutorialObjDone = false;
  private kills = 0;
  private wallet = new Wallet();
  private get coinsEarned(): number {
    return this.wallet.value;
  }
  private set coinsEarned(next: number) {
    this.wallet.set(next, this.stage);
  }
  private coinsSpent = 0;
  private shardsEarned = 0;
  private chestsOpened = 0;
  private chestCantAffordCd = 0;
  private stage = 1;
  private finalSwarmActive = false;
  private finalSwarmTime = 0;
  private lastSwarmTier = 0;
  private portal: PortalEntity | null = null;
  private currentShrineChoices: ShrineChoice[] = [];
  private bossesDefeated = 0;
  private highestHit = 0;
  private evolvedThisRun: string[] = [];
  private spawnTimer = 0;
  private eliteTimer = 50;
  private bossSpawnIndex = 0;
  private nextBossTime = 150;
  private chestTimer = 42;
  private shrineTimer = 34;
  private artifactTimer = 18;
  private activeMutators = new Set<MutatorId>();
  private arenaEventTimer = 68;
  private arenaEventCount = 0;
  private xpCombo = 0;
  private xpComboTimer = 0;
  private activeBuff: { label: string; remaining: number; dmgBonus: number } | null = null;
  private banner: { id: number; title: string; subtitle: string; accent: string; timer: number } | null = null;
  private bannerUid = 1;
  private killStreak = 0;
  private killStreakTimer = 0;
  private totalXpCollected = 0;
  private flash: { id: number; color: string; timer: number } | null = null;
  private flashUid = 1;
  private lastMassiveHitTime = 0;
  private lastCritVfxTime = 0;
  private lastImpactVfxTime = 0;
  private runSummary: RunSummary | null = null;
  private enemyUid = 1;
  private dmgUid = 1;
  private dmgQueue: Array<{ id: number; text: string; wx: number; wy: number; wz: number; life: number; crit: boolean; heal?: boolean; color?: string }> = [];
  private pendingNewAchievements: string[] = [];

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private camYaw = 0;
  private camFocusX = 0;
  private camFocusZ = 0;
  private camFollowBaseY = 0;
  private camDistCur = 13.0;

  // Loop & timing
  private frameId = 0;
  private lastTimestamp = 0;
  private hudTimer = 0;
  private menuOrbitAngle = 0;
  private previewMode: 'none' | 'hero' | 'biome' = 'none';
  private previewAction: 'idle' | 'swing' | 'spin' | 'leap' | 'cast' = 'idle';
  private previewActionTimer = 1.1;
  private previewActionElapsed = 0;
  private previewActionDur = 0.85;
  private previewAttackFired = false;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private contextLost = false;
  private disposed = false;
  private currentMapId: MapId;
  private currentCharId: CharacterId;
  private currentMode: GameModeId;
  private currentRunRewardedClaimed = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    onHud: (snapshot: HudSnapshot) => void,
    onSaveChange: (save: SaveData) => void
  ) {
    this.container = container;
    this.save = initialSave;
    this.onHud = onHud;
    this.onSaveChange = onSaveChange;
    this.currentMapId = initialSave.selectedMap;
    this.currentCharId = initialSave.selectedCharacter;
    this.currentMode = initialSave.selectedMode;

    const reportedDevice = getCrazyGamesDeviceType();
    this.isMobileDevice = reportedDevice ? reportedDevice !== 'desktop' : typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pxScale = this.getPixelScale();
    this.renderer.setSize(Math.max(320, Math.floor(width * pxScale)), Math.max(180, Math.floor(height * pxScale)), false);
    this.renderer.domElement.className = 'pixelated';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 780);
    this.camera.position.set(0, 18, 22);

    this.hemiLight = new THREE.HemisphereLight(0x425763, 0x101211, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xcfe2e8, 1.75);
    this.sunLight.position.copy(_sunDir).multiplyScalar(42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    const d = SHADOW_FRUSTUM_HALF;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.028;
    this.sunLight.shadow.radius = 2.8;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cb89e, 1.15);
    this.rimLight.position.set(-22, 14, -26);
    this.scene.add(this.rimLight);

    // Dedicated hero spotlight pair so characters always read crisply over dark biomes without blowing out bloom
    this.heroKeyLight = new THREE.PointLight(0xfff4dd, 7.5, 22, 1.5);
    this.heroKeyLight.position.set(2.4, 3.6, 3.6);
    this.scene.add(this.heroKeyLight);

    this.heroRimLight = new THREE.PointLight(0x9be2ff, 4.0, 18, 1.5);
    this.heroRimLight.position.set(-2.4, 3.0, -2.8);
    this.scene.add(this.heroRimLight);

    this.scene.add(this.worldGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.vfxGroup);

    this.shadowTex = createContactShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    // Single instanced contact shadow AO decal buffer for all enemies & bosses (1 draw call!)
    this.enemyShadowInst = new THREE.InstancedMesh(this.shadowGeo, this.shadowMat, MAX_ENEMY_SHADOWS);
    this.enemyShadowInst.count = 0;
    this.enemyShadowInst.frustumCulled = false;
    this.scene.add(this.enemyShadowInst);

    // HDR post-processing composer: linear HalfFloat render target -> selective UnrealBloomPass -> OutputPass (single ACESFilmic tone map)
    if (!this.isSoftwareGl) {
      this.composerRT = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRT);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.34,
        0.35,
        1.08
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.applyQualitySettings();

    this.gemGeo.userData.shared = true;
    this.gemCoreGeo.userData.shared = true;
    this.gemHaloGeo.userData.shared = true;
    this.gemBeamGeo.userData.shared = true;
    this.coinGeo.userData.shared = true;
    this.particleGeo.userData.shared = true;
    this.shadowGeo.userData.shared = true;
    this.projGeoSphere.userData.shared = true;
    this.projGeoDagger.userData.shared = true;
    this.projGeoBoomerang.userData.shared = true;
    this.orbGeo.userData.shared = true;
    this.shadowMat.userData.shared = true;
    this.projGeoDagger.rotateX(Math.PI * 0.5);
    this.projGeoBoomerang.rotateX(Math.PI * 0.5);

    preloadHeroModels(this.currentCharId);
    this.buildWorld(this.currentMapId);
    this.rebuildPlayer(this.currentCharId);
    this.resetStatsForRun();

    sound.setVolumes(initialSave.settings.musicVolume, initialSave.settings.sfxVolume);

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // ignore shader pre-warm issues on quirky drivers
      }
    }

    this.bindEvents();
    window.addEventListener('crazygames-sdk-ready', this.handleCrazyGamesSdkReady);
    this.handleCrazyGamesSdkReady();
    this.lastTimestamp = performance.now();
    this.emitHud();
    this.loop(this.lastTimestamp);
  }

  private getPixelScale(): number {
    if (this.isSoftwareGl) return 0.4;
    if (this.isMobileDevice) return 0.42;
    const q = this.save.settings.graphicsQuality;
    return q === 'high' ? 0.62 : q === 'medium' ? 0.52 : 0.42;
  }

  private applyQualitySettings(): void {
    const q = this.save.settings.graphicsQuality;
    const isLow = q === 'low';
    const isHigh = q === 'high';
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const pxScale = this.getPixelScale();
    const rw = Math.max(1, Math.floor(w * pxScale));
    const rh = Math.max(1, Math.floor(h * pxScale));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(rw, rh, false);

    const shadowsOn = !this.isSoftwareGl && !this.isMobileDevice && !isLow;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      const desiredSize = isHigh ? 2048 : 1024;
      this.sunLight.shadow.radius = isHigh ? 2.5 : 1.8;
      if (shadowsOn && this.sunLight.shadow.mapSize.width !== desiredSize) {
        this.sunLight.shadow.mapSize.set(desiredSize, desiredSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
        this.sunLight.shadow.needsUpdate = true;
      }
      this.currentShadowMapSize = desiredSize;
    }

    // Low disables Fresnel rim outline, normal maps, and bloom for maximum smoothness
    setFresnelRimEnabled(!isLow);
    for (let i = 0; i < this.normalBindings.length; i++) {
      const nb = this.normalBindings[i];
      const nextMap = isLow ? null : nb.normalMap;
      if (nb.mat.normalMap !== nextMap) {
        nb.mat.normalMap = nextMap;
        nb.mat.needsUpdate = true;
      }
    }

    this.useBloom = !this.isSoftwareGl && !this.isMobileDevice && !isLow && this.composer !== null;
    if (this.bloomPass) {
      this.bloomPass.enabled = this.useBloom;
      this.bloomPass.strength = isHigh ? 0.16 : 0.11;
      this.bloomPass.radius = isHigh ? 0.2 : 0.16;
      this.bloomPass.threshold = 1.48;
    }
    if (this.composer) {
      this.composer.setPixelRatio(1);
      this.composer.setSize(rw, rh);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    const dom = this.renderer.domElement;
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handlePointerDown = () => {
    sound.unlock();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const pxScale = this.getPixelScale();
    const rw = Math.max(1, Math.floor(w * pxScale));
    const rh = Math.max(1, Math.floor(h * pxScale));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(rw, rh, false);
    if (this.composer) {
      this.composer.setSize(rw, rh);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(rw * 0.5)), Math.max(1, Math.floor(rh * 0.5)));
    }
  };

  private handleBlur = () => {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
    }
    if (document.hidden && this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    sound.unlock();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (code === 'Escape') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'playing') {
      if (code === 'Space') this.triggerDash();
    } else if (this.phase === 'levelup') {
      if (code === 'Digit1' && this.currentChoices[0]) this.selectUpgrade(this.currentChoices[0].id);
      if (code === 'Digit2' && this.currentChoices[1]) this.selectUpgrade(this.currentChoices[1].id);
      if (code === 'Digit3' && this.currentChoices[2]) this.selectUpgrade(this.currentChoices[2].id);
    } else if (this.phase === 'shrine') {
      if (code === 'Digit1' && this.currentShrineChoices[0]) this.selectShrineBoost(this.currentShrineChoices[0].id);
      if (code === 'Digit2' && this.currentShrineChoices[1]) this.selectShrineBoost(this.currentShrineChoices[1].id);
      if (code === 'Digit3' && this.currentShrineChoices[2]) this.selectShrineBoost(this.currentShrineChoices[2].id);
    } else if (this.phase === 'gameover' || this.phase === 'victory') {
      if (code === 'KeyR') this.startRun();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  // --- Public API for React UI ---
  public updateSave(next: SaveData): void {
    const mapChanged = next.selectedMap !== this.currentMapId && this.phase === 'menu';
    const charChanged = next.selectedCharacter !== this.currentCharId && this.phase === 'menu';
    this.save = next;
    sound.setVolumes(next.settings.musicVolume, next.settings.sfxVolume);
    this.applyQualitySettings();
    if (mapChanged) {
      this.currentMapId = next.selectedMap;
      this.buildWorld(this.currentMapId);
    }
    if (charChanged) {
      this.currentCharId = next.selectedCharacter;
      this.rebuildPlayer(this.currentCharId);
    }
    this.emitHud();
  }

  public setTouchMove(dx: number, dz: number): void {
    if (this.phase !== 'playing') {
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
      return;
    }
    this.touchMoveX = THREE.MathUtils.clamp(Number.isFinite(dx) ? dx : 0, -1, 1);
    this.touchMoveZ = THREE.MathUtils.clamp(Number.isFinite(dz) ? dz : 0, -1, 1);
  }

  public setPreviewMode(mode: boolean | 'none' | 'hero' | 'biome'): void {
    if (typeof mode === 'boolean') {
      this.previewMode = mode ? 'hero' : 'none';
    } else {
      this.previewMode = mode;
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = 0.14;
    this.tryExecuteJump();
  }

  public triggerDash(): void {
    this.triggerJump();
  }

  private tryExecuteJump(): void {
    if (this.jumpBufferTimer <= 0) return;
    const maxJumps = Math.max(1, this.stats.maxJumps ?? 1);
    const canFirstJump = (this.isGrounded || this.coyoteTimer > 0) && this.jumpsUsed === 0;
    const canAirJump = !this.isGrounded && this.coyoteTimer <= 0 && this.jumpsUsed < maxJumps;
    if (!canFirstJump && !canAirJump) return;

    this.jumpBufferTimer = 0;
    const isDouble = !canFirstJump;
    const galeMult = this.activeArtifactBuffs.has('zephyr_boots') ? 1.25 : 1;
    const jumpForce = (this.stats.jumpForce ?? 15.8) * galeMult * (isDouble ? 0.94 : 1);
    this.playerVy = jumpForce;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpsUsed = isDouble ? this.jumpsUsed + 1 : 1;

    const grantLunge = isDouble || this.dashCooldownTimer <= 0;
    if (grantLunge) {
      this.dashTimer = 0.18;
      this.playerInvuln = Math.max(this.playerInvuln, 0.24);
      if (!isDouble) {
        this.dashCooldownTimer = this.stats.dashCooldown * 0.45;
      }

      // Forward momentum boost on jump
      const len = Math.hypot(this.playerVx, this.playerVz);
      const boost = 5.2;
      if (len > 0.5) {
        this.dashDirX = this.playerVx / len;
        this.dashDirZ = this.playerVz / len;
        this.playerVx += this.dashDirX * boost;
        this.playerVz += this.dashDirZ * boost;
      } else {
        this.dashDirX = this.playerFacingX;
        this.dashDirZ = this.playerFacingZ;
      }
    }

    const groundY = getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId);
    sound.playJump(isDouble);
    this.spawnBurst(this.playerX, groundY + this.playerY + 0.25, this.playerZ, isDouble ? 0xbae6fd : 0xd8b468, isDouble ? 14 : 10, 6.2);
    this.spawnSlashRing(this.playerX, this.playerZ, isDouble ? 0x7dd3fc : 0xd8b468, 0.4, isDouble ? 3.2 : 2.6, 1.1, 0.26, groundY + this.playerY + 0.14);

    if (this.tutorialActive && !this.tutorialDashed) {
      this.tutorialDashed = true;
      this.advanceTutorial();
    }
  }

  public skipTutorial(): void {
    this.tutorialActive = false;
    if (!this.save.tutorialCompleted) {
      this.save.tutorialCompleted = true;
      this.onSaveChange({ ...this.save });
    }
    this.emitHud();
  }

  public replayTutorial(): void {
    this.save.tutorialCompleted = false;
    this.onSaveChange({ ...this.save });
    this.startRun();
  }

  public toggleMute(): void {
    sound.setMuted(!sound.isMuted());
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.keys.clear();
    this.phase = 'paused';
    sound.pause();
    cgGameplayStop();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    sound.resume();
    cgGameplayStart();
    this.emitHud();
  }

  public endRun(): void {
    if (this.phase !== 'paused') return;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.keys.clear();
    this.finishRun(false);
  }

  public returnToMenu(): void {
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.keys.clear();
    this.clearEntities();
    this.phase = 'menu';
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.runSummary = null;
    this.banner = null;
    this.flash = null;
    this.killStreak = 0;
    this.bossSpawnIndex = 0;
    // Sync displayed biome & hero back to player's saved selection (e.g. after a Daily run)
    if (MAPS[this.save.selectedMap] && this.currentMapId !== this.save.selectedMap) {
      this.currentMapId = this.save.selectedMap;
      this.buildWorld(this.currentMapId);
    }
    if (CHARACTERS[this.save.selectedCharacter] && this.currentCharId !== this.save.selectedCharacter) {
      this.currentCharId = this.save.selectedCharacter;
      this.rebuildPlayer(this.currentCharId);
    }
    sound.setIntensity('menu');
    cgGameplayStop();
    this.playerX = 0;
    this.playerZ = 0;
    const baseGroundY = getTerrainHeightAt(0, 0, this.currentMapId);
    this.playerRig.group.position.set(0, baseGroundY, 0);
    this.playerRig.body.rotation.x = 0;
    this.playerShadow.position.set(0, baseGroundY + 0.04, 0);
    this.dashRing.position.set(0, baseGroundY + 0.06, 0);
    this.collectRing.position.set(0, baseGroundY + 0.07, 0);
    this.emitHud();
  }

  public claimRewardedDoubleCoins(): void {
    if (!this.runSummary || this.currentRunRewardedClaimed) return;
    this.currentRunRewardedClaimed = true;
    const extraShards = this.runSummary.shardsEarned;
    this.save.shards += extraShards;
    this.runSummary = {
      ...this.runSummary,
      shardsEarned: this.runSummary.shardsEarned + extraShards,
      rewardedDoubleAvailable: false,
    };
    this.onSaveChange({ ...this.save });
    sound.playChest();
    this.emitHud();
  }

  public startRun(): void {
    sound.unlock();
    sound.playStartRun();

    const requestedMode = this.save.selectedMode;
    this.currentMode = getModeUnlockStatus(requestedMode, this.save.stats).unlocked
      ? requestedMode
      : 'classic';
    let mapId: MapId = MAPS[this.save.selectedMap] ? this.save.selectedMap : 'forgotten_forest';
    let charId = CHARACTERS[this.save.selectedCharacter] ? this.save.selectedCharacter : 'wanderer';
    if (this.currentMode === 'daily') {
      const daily = getDailyChallengeInfo();
      mapId = daily.mapId;
      charId = daily.characterId;
    }

    if (mapId !== this.currentMapId) {
      this.currentMapId = mapId;
      this.buildWorld(mapId);
    }
    this.currentCharId = charId;
    this.rebuildPlayer(charId);
    this.clearEntities();
    this.resetStatsForRun();

    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerFacingX = 0;
    this.playerFacingZ = 1;
    this.playerRotY = 0;
    this.playerInvuln = 1.0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
    this.peakAirHeight = 0;
    this.camYaw = 0;
    this.camFocusX = 0;
    this.camFocusZ = 0;
    const startGroundY = getTerrainHeightAt(0, 0, this.currentMapId);
    this.prevGroundY = startGroundY;
    this.camFollowBaseY = startGroundY;
    this.camDistCur = 13.0;
    this.camera.position.set(0, this.camFollowBaseY + 11.2, -20.0);
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.bossTookDamage = false;
    this.currentRunRewardedClaimed = false;

    this.runTime = 0;
    this.stageTime = 0;
    resetExpansionForStage(true);
    this.level = 1;
    this.xp = 0;
    this.xpToNext = getXpForNextLevel(1);
    this.levelUpQueue = 0;
    this.currentChoices = [];
    this.rerollsLeft = 3;
    this.banishesLeft = 2;
    this.banishedKeys.clear();
    this.kills = 0;
    this.coinsEarned = 0;
    this.coinsSpent = 0;
    this.shardsEarned = 0;
    this.bossesDefeated = 0;
    this.highestHit = 0;
    this.chestsOpened = 0;
    this.chestCantAffordCd = 0;
    this.stage = 1;
    this.finalSwarmActive = false;
    this.finalSwarmTime = 0;
    this.lastSwarmTier = 0;
    this.currentShrineChoices = [];
    this.evolvedThisRun = [];
    this.pendingNewAchievements = [];
    this.runSummary = null;
    this.activeBuff = null;
    this.xpCombo = 0;
    this.killStreak = 0;
    this.killStreakTimer = 0;
    this.totalXpCollected = 0;
    this.flash = null;
    this.lastMassiveHitTime = 0;
    this.lastCritVfxTime = 0;
    this.bossSpawnIndex = 0;

    if (this.currentMode === 'classic') {
      this.targetTime = RUN_LENGTH_SECONDS[this.save.selectedRunLength].seconds;
      this.nextBossTime = Math.round(this.targetTime * 0.5);
    } else if (this.currentMode === 'endless') {
      this.targetTime = null;
      this.nextBossTime = 165;
    } else if (this.currentMode === 'boss_rush') {
      this.targetTime = null;
      this.nextBossTime = 12;
      this.stats.xpMult *= 2.0;
      this.stats.damageMult *= 1.25;
      // Grant starter extra weapon in Boss Rush for immediate excitement
      this.addWeapon('fire_wand');
    } else if (this.currentMode === 'challenge') {
      this.targetTime = 360;
      this.nextBossTime = 190;
      this.stats.damageMult *= 1.4;
      this.stats.maxHp = Math.round(this.stats.maxHp * 0.7);
      this.stats.hp = this.stats.maxHp;
    } else {
      // daily
      this.targetTime = 360;
      this.nextBossTime = 185;
      this.stats.xpMult *= 1.3;
      this.stats.areaMult *= 1.2;
    }

    this.activeMutators = new Set<MutatorId>(
      Array.isArray(this.save.selectedMutators) ? this.save.selectedMutators : []
    );
    if (this.activeMutators.has('swarm_tide')) {
      this.stats.xpMult *= 1.2;
    }
    if (this.activeMutators.has('glass_cannon')) {
      this.stats.damageMult *= 1.35;
      this.stats.critChance = Math.min(0.95, this.stats.critChance + 0.12);
    }
    if (this.activeMutators.has('overclock')) {
      this.stats.moveSpeed *= 1.18;
      this.stats.attackSpeedMult *= 1.18;
    }
    if (this.activeMutators.has('greed_tax')) {
      this.stats.luck += 0.3;
      this.stats.goldMult *= 1.4;
    }
    if (this.activeMutators.has('blood_moon')) {
      this.nextBossTime = Math.max(10, Math.round(this.nextBossTime * 0.75));
    }

    this.spawnTimer = 1.65;
    this.eliteTimer = (this.currentMode === 'boss_rush' ? 35 : 52) * (this.activeMutators.has('blood_moon') ? 0.75 : 1);
    this.chestTimer = 42;
    this.shrineTimer = 28;
    this.artifactTimer = this.activeMutators.has('artifact_storm') ? 14 : 28 + Math.random() * 10;
    this.arenaEventTimer = 68;
    this.arenaEventCount = 0;
    this.activeArtifactBuffs.clear();
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.slipstreamTimer = 0;
    this.tutorialActive = !this.save.tutorialCompleted && this.currentMode !== 'boss_rush';
    this.tutorialStep = 1;
    this.tutorialMoveDist = 0;
    this.tutorialDashed = false;
    this.tutorialXpCount = 0;
    this.tutorialUpgraded = false;
    this.tutorialObjDone = false;

    // Gentle, slower opening wave so the first seconds feel welcoming and readable
    const starterCount = this.currentMode === 'boss_rush' ? 4 : 3;
    for (let i = 0; i < starterCount; i++) {
      this.spawnEnemy('swarmer', 21 + Math.random() * 5);
    }
    // Spawn an early glowing XP cluster nearby to guide player movement naturally
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      this.spawnGem(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 10, 'xp');
    }
    // Spawn starter gold coins nearby so the first chest feels achievable quickly!
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 1.1;
      this.spawnGem(Math.cos(a) * 8.2, Math.sin(a) * 8.2, 4, 'gold');
    }
    // Spawn one visible Chest, one Charge Shrine & two starter Field Artifacts immediately!
    this.spawnChest(-13, 10);
    this.spawnShrine(14, -12, 'damage');
    this.spawnArtifact(-11, -7, 'elixir_potion');
    this.spawnArtifact(10, 9, 'magnet_core');

    this.showBanner(
      MAPS[this.currentMapId].name,
      this.currentMode === 'boss_rush'
        ? 'Boss Rush · First boss incoming!'
        : this.tutorialActive
        ? 'Tutorial started · Follow the guide above'
        : 'Move, collect artifacts & survive the tide',
      MAPS[this.currentMapId].accent
    );

    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    sound.setBiome(this.currentMapId);
    sound.setIntensity('calm');
    cgGameplayStart();
    this.emitHud();
  }

  private resetStatsForRun(): void {
    this.lastImpactVfxTime = -1;
    const ch = CHARACTERS[this.currentCharId];
    const p = this.save.permUpgrades;
    const hpLv = p.maxHp || 0;
    const dmgLv = p.damage || 0;
    const spdLv = p.moveSpeed || 0;
    const xpLv = p.xpGain || 0;
    const armLv = p.armor || 0;
    const luckLv = p.luck || 0;
    const goldLv = p.gold || 0;
    const pickLv = p.pickup || 0;
    const critLv = p.critChance || 0;
    const hasteLv = p.attackSpeed || 0;

    const maxHp = Math.round(ch.stats.maxHp + hpLv * 12);
    this.stats = {
      maxHp,
      hp: maxHp,
      shield: 0,
      maxShield: 0,
      shieldRegenTimer: 0,
      armor: Math.min(0.65, ch.stats.armor + armLv * 0.03),
      hpRegen: 0.25,
      moveSpeed: ch.stats.moveSpeed * (1 + spdLv * 0.06),
      damageMult: ch.stats.damageMult * (1 + dmgLv * 0.06),
      attackSpeedMult: ch.stats.attackSpeedMult * (1 + hasteLv * 0.035),
      critChance: Math.min(0.65, ch.stats.critChance + critLv * 0.025),
      critDamage: 1.75,
      extraProjectiles: ch.id === 'pyromancer' ? 1 : 0,
      areaMult: ch.stats.areaMult,
      rangeMult: 1.0,
      dashCooldown: ch.stats.dashCooldown,
      pickupRadius: ch.stats.pickupRadius * (1 + pickLv * 0.18),
      xpMult: ch.stats.xpMult * (1 + xpLv * 0.07),
      luck: 1.0 + luckLv * 0.08,
      goldMult: 1.0 + goldLv * 0.1,
      lifeSteal: 0,
      explosiveKills: 0,
      chainReaction: 0,
      curse: 0,
      jumpForce: ch.stats.jumpForce ?? 15.8,
      maxJumps: ch.stats.maxJumps ?? 1,
    };

    this.activeWeapons = [];
    this.rebuildOrbVisuals();
    this.addWeapon(ch.startingWeapon);
  }

  private addWeapon(id: WeaponId): void {
    if (this.activeWeapons.some((w) => w.id === id)) return;
    const def = WEAPONS[id];
    this.activeWeapons.push({
      id,
      level: 1,
      cooldown: 0.25,
      maxCooldown: def.baseCooldown,
      damageMult: 1,
      areaMult: 1,
      extraCount: 0,
      speedMult: 1,
      totalDamage: 0,
    });
    if (!this.save.discoveredWeapons.includes(id)) {
      this.save.discoveredWeapons.push(id);
    }
    this.activeSynergies = computeActiveSynergies(this.activeWeapons);
    if (id === 'arcane_orb') this.rebuildOrbVisuals();
  }

  private isSynergyActive(id: ActiveSynergyState['id']): boolean {
    return this.activeSynergies.some((s) => s.id === id && s.active);
  }

  private getEffectiveExtraProjectiles(): number {
    return this.stats.extraProjectiles + (this.activeArtifactBuffs.has('duplicator_prism') ? 1 : 0);
  }

  private getEffectiveDamageMult(): number {
    const buffMult = this.activeBuff ? 1 + this.activeBuff.dmgBonus : 1;
    const strikeBonus = this.isSynergyActive('strike') ? 1.18 : 1;
    const overdriveBonus = this.overdriveTimer > 0 ? 1.25 : 1;
    return this.stats.damageMult * buffMult * strikeBonus * overdriveBonus;
  }

  private getEffectiveHasteMult(): number {
    const stormBonus = this.isSynergyActive('storm') ? 1.16 : 1;
    const overdriveBonus = this.overdriveTimer > 0 ? 1.35 : 1;
    const slipBonus = this.slipstreamTimer > 0 ? 1.25 : 1;
    return this.stats.attackSpeedMult * stormBonus * overdriveBonus * slipBonus;
  }

  private getEffectiveAreaMult(): number {
    const flameBonus = this.isSynergyActive('flame') ? 1.2 : 1;
    const techBonus = this.isSynergyActive('tech') ? 1.18 : 1;
    return this.stats.areaMult * flameBonus * techBonus;
  }

  private getEffectivePickupRadius(): number {
    const overdriveBonus = this.overdriveTimer > 0 ? 1.5 : 1;
    const lodestoneBonus = this.activeArtifactBuffs.has('lodestone_ring') ? 2.3 : 1;
    return this.stats.pickupRadius * overdriveBonus * lodestoneBonus;
  }

  private getEffectiveXpMult(): number {
    const arcaneBonus = this.isSynergyActive('arcane') ? 1.12 : 1;
    const crownBonus = this.activeArtifactBuffs.has('wisdom_crown') ? 1.45 : 1;
    return this.stats.xpMult * arcaneBonus * crownBonus;
  }

  private getEffectiveLuck(): number {
    return this.stats.luck + (this.activeArtifactBuffs.has('golden_clover') ? 0.25 : 0);
  }

  private getEffectiveGoldMult(): number {
    const mutBonus = 1 + getMutatorCoinBonus(Array.from(this.activeMutators));
    const bloodBonus = this.activeMutators.has('blood_moon') ? 1.25 : 1;
    return this.stats.goldMult * (this.activeArtifactBuffs.has('golden_clover') ? 1.35 : 1) * mutBonus * bloodBonus;
  }

  private advanceTutorial(): void {
    if (!this.tutorialActive) return;
    if (this.tutorialStep === 1 && this.tutorialMoveDist >= 7) {
      this.tutorialStep = 2;
      sound.playSelect();
    } else if (this.tutorialStep === 2 && this.tutorialDashed) {
      this.tutorialStep = 3;
      sound.playSelect();
    } else if (this.tutorialStep === 3 && (this.tutorialXpCount >= 3 || this.level >= 2)) {
      this.tutorialStep = 4;
      sound.playSelect();
    } else if (this.tutorialStep === 4 && this.tutorialUpgraded) {
      this.tutorialStep = 5;
      sound.playSelect();
    } else if (
      this.tutorialStep === 5 &&
      (this.tutorialObjDone || this.level >= 3 || this.kills >= 18)
    ) {
      this.tutorialActive = false;
      this.save.tutorialCompleted = true;
      this.coinsEarned += 50;
      this.showBanner('Tutorial Complete!', '+50 Bonus Coins earned', '#4ade80');
      this.triggerFlash('#4ade80', 0.2);
      sound.playVictory();
      this.onSaveChange({ ...this.save });
    }
  }

  private getTutorialHud(): TutorialHudState | null {
    if (!this.tutorialActive) return null;
    if (this.tutorialStep === 1) {
      return {
        step: 1,
        totalSteps: 5,
        title: 'Move & turn',
        description: 'W/S to move forward & back, A/D to turn (or use joystick).',
        progress: Math.min(7, Math.floor(this.tutorialMoveDist)),
        target: 7,
        actionKey: 'WASD',
      };
    }
    if (this.tutorialStep === 2) {
      return {
        step: 2,
        totalSteps: 5,
        title: 'Jump over danger',
        description: 'Press Space to leap over swarms & trigger a slam shockwave on landing.',
        progress: this.tutorialDashed ? 1 : 0,
        target: 1,
        actionKey: 'Space',
      };
    }
    if (this.tutorialStep === 3) {
      return {
        step: 3,
        totalSteps: 5,
        title: 'Gather glowing XP gems',
        description: 'Your weapons auto-attack. Pick up XP gems to level up.',
        progress: Math.min(3, this.tutorialXpCount),
        target: 3,
      };
    }
    if (this.tutorialStep === 4) {
      return {
        step: 4,
        totalSteps: 5,
        title: 'Pick an Upgrade',
        description: 'Choose a card (1–3) on level-up. Try Reroll or Banish too!',
        progress: this.tutorialUpgraded ? 1 : 0,
        target: 1,
        actionKey: '1–3',
      };
    }
    return {
      step: 5,
      totalSteps: 5,
      title: 'Grab an Artifact or Shrine',
      description: 'Collect a glowing Potion/Magnet Artifact or stand in the Shrine ring.',
      progress: this.tutorialObjDone ? 1 : 0,
      target: 1,
    };
  }

  private rebuildOrbVisuals(): void {
    for (const o of this.orbVisuals) this.vfxGroup.remove(o.mesh);
    this.orbVisuals = [];
    const orbW = undefined as ActiveWeaponState | undefined; // old orbit weapon removed
    if (!orbW) return;
    const count = WEAPONS.arcane_orb.baseCount + orbW.extraCount + this.stats.extraProjectiles;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.55,
        roughness: 0.1,
        metalness: 0.35,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(this.orbGeo, mat);
      this.vfxGroup.add(mesh);
      this.orbVisuals.push({
        mesh,
        weaponId: 'arcane_orb',
        angleOffset: (i / count) * Math.PI * 2,
        hitCooldowns: new Map(),
      });
    }
  }

  public selectUpgrade(choiceId: string): void {
    const choice = this.currentChoices.find((c) => c.id === choiceId);
    if (!choice) return;
    this.spawnSlashRing(this.playerX, this.playerZ, 0xffd166, 0.4, 7, 1.2, 0.45);
    this.spawnBurst(this.playerX, 2, this.playerZ, 0xffd166, 24, 10);
    for (const o of this.enemies) {
      const dx = o.x - this.playerX;
      const dz = o.z - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (o.bossId || d > 7 || d < 0.01) continue;
      o.x += (dx / d) * (7 - d) * 0.6;
      o.z += (dz / d) * (7 - d) * 0.6;
    }
    sound.unlock();

    if (choice.applyKey.startsWith('evo:')) {
      const evoId = choice.applyKey.slice(4) as EvolutionId;
      const evo = EVOLUTIONS[evoId];
      const w = this.activeWeapons.find((x) => x.id === evo.baseWeapon);
      if (w) {
        w.evolved = evoId;
        w.damageMult *= 1.38;
        w.areaMult *= 1.28;
        w.speedMult *= 1.18;
        this.evolvedThisRun.push(evo.name);
        if (!this.save.discoveredEvolutions.includes(evoId)) {
          this.save.discoveredEvolutions.push(evoId);
        }
        this.save.stats.evolutionsCount += 1;
        this.showBanner('Evolution Unlocked', evo.name, evo.color);
        this.triggerFlash(evo.color);
        sound.playEvolution();
        this.spawnBurst(this.playerX, 1.4, this.playerZ, evo.accentHex, 26, 12);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      }
    } else if (choice.applyKey.startsWith('wnew:')) {
      const id = choice.applyKey.slice(5) as WeaponId;
      this.addWeapon(id);
      sound.playSelect();
    } else if (choice.applyKey.startsWith('wup:')) {
      const [, idStr, multStr] = choice.applyKey.split(':');
      const mult = Number(multStr) || 1;
      const w = this.activeWeapons.find((x) => x.id === (idStr as WeaponId));
      if (w) {
        if (w.level % 2 === 1) w.extraCount += 1;
        w.level += 1;
        w.damageMult *= 1 + 0.1 * mult;
        w.speedMult *= 1 + 0.05 * mult;
        w.areaMult *= 1 + 0.05 * mult;
      }
      sound.playSelect();
    } else if (choice.applyKey.startsWith('stat:')) {
      const [, key, multStr] = choice.applyKey.split(':');
      const m = Number(multStr) || 1;
      switch (key) {
        case 'dmg':
          this.stats.damageMult *= 1 + 0.12 * m;
          break;
        case 'haste':
          this.stats.attackSpeedMult *= 1 + 0.1 * m;
          break;
        case 'crit':
          this.stats.critChance = Math.min(1.85, this.stats.critChance + 0.07 * m);
          this.stats.critDamage += 0.14 * m;
          break;
        case 'proj':
          this.stats.extraProjectiles += 1;
          this.stats.attackSpeedMult *= 0.94;
          this.rebuildOrbVisuals();
          break;
        case 'area':
          this.stats.areaMult *= 1 + 0.14 * m;
          this.stats.rangeMult *= 1 + 0.1 * m;
          break;
        case 'hp': {
          const add = Math.round(24 * m);
          this.stats.maxHp += add;
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + add + 16);
          break;
        }
        case 'armor':
          this.stats.armor = Math.min(0.68, this.stats.armor + 0.06 * m);
          break;
        case 'regen':
          this.stats.hpRegen += 1.2 * m;
          break;
        case 'shield':
          this.stats.maxShield += Math.round(25 * m);
          this.stats.shield = this.stats.maxShield;
          break;
        case 'speed':
          this.stats.moveSpeed *= 1 + 0.1 * m;
          this.stats.dashCooldown = Math.max(0.55, this.stats.dashCooldown * (1 - 0.08 * m));
          break;
        case 'magnet':
          this.stats.pickupRadius *= 1 + 0.42 * m;
          this.stats.moveSpeed *= 1 + 0.06 * m;
          break;
        case 'leap':
          this.stats.maxJumps = (this.stats.maxJumps ?? 1) + 1;
          this.stats.jumpForce = (this.stats.jumpForce ?? 15.8) * (1 + 0.12 * m);
          break;
        case 'xp':
          this.stats.xpMult *= 1 + 0.14 * m;
          this.stats.pickupRadius *= 1 + 0.24 * m;
          break;
        case 'luck':
          this.stats.luck += 0.12 * m;
          this.stats.goldMult *= 1 + 0.16 * m;
          break;
        case 'lifesteal':
          this.stats.lifeSteal += 0.006 * m;
          break;
        case 'explode':
          this.stats.explosiveKills += m >= 1.6 ? 2 : 1;
          break;
        case 'glass':
          this.stats.damageMult *= 1.3;
          this.stats.maxHp = Math.max(40, this.stats.maxHp - 15);
          this.stats.hp = Math.min(this.stats.hp, this.stats.maxHp);
          break;
        case 'curse':
          this.stats.curse += 1;
          this.stats.xpMult *= 1.28;
          this.stats.goldMult *= 1.28;
          break;
      }
      sound.playSelect();
    }

    this.levelUpQueue = Math.max(0, this.levelUpQueue - 1);
    if (this.tutorialActive && !this.tutorialUpgraded) {
      this.tutorialUpgraded = true;
      if (this.tutorialStep < 4) this.tutorialStep = 4;
      this.advanceTutorial();
    }
    if (this.levelUpQueue > 0) {
      this.currentChoices = generateUpgradeChoices(
        this.activeWeapons,
        this.stats,
        this.level,
        this.banishedKeys,
        this.currentCharId
      );
      this.phase = 'levelup';
    } else {
      this.currentChoices = [];
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
    }
    this.emitHud();
  }

  public rerollUpgrades(): void {
    if (this.phase !== 'levelup' || this.rerollsLeft <= 0) {
      sound.playError();
      return;
    }
    sound.unlock();
    this.rerollsLeft -= 1;
    this.currentChoices = generateUpgradeChoices(
      this.activeWeapons,
      this.stats,
      this.level,
      this.banishedKeys,
      this.currentCharId
    );
    sound.playReroll();
    this.emitHud();
  }

  public banishUpgrade(choiceId: string): void {
    if (this.phase !== 'levelup' || this.banishesLeft <= 0) {
      sound.playError();
      return;
    }
    const choice = this.currentChoices.find((c) => c.id === choiceId);
    if (!choice || choice.category === 'evolution') {
      sound.playError();
      return;
    }
    sound.unlock();
    if (choice.applyKey.startsWith('wnew:') || choice.applyKey.startsWith('wup:')) {
      const id = choice.applyKey.split(':')[1];
      this.banishedKeys.add(`weapon:${id}`);
    } else if (choice.applyKey.startsWith('stat:')) {
      const key = choice.applyKey.split(':')[1];
      this.banishedKeys.add(`stat:${key}`);
    }
    this.banishesLeft -= 1;
    this.currentChoices = generateUpgradeChoices(
      this.activeWeapons,
      this.stats,
      this.level,
      this.banishedKeys,
      this.currentCharId
    );
    sound.playBanish();
    this.emitHud();
  }

  // --- World Building ---
  private disposeObjectTree(root: THREE.Object3D): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    root.userData.disposed = true;
    root.traverse((obj) => {
      obj.userData.disposed = true;
      const disposeExtra = obj.userData.disposeExtra as (() => void) | undefined;
      if (disposeExtra) {
        obj.userData.disposeExtra = undefined;
        disposeExtra();
      }
      if (obj.userData.shared) return;
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.userData.shared && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m || m.userData.shared || disposedMats.has(m)) continue;
          disposedMats.add(m);
          const std = m as THREE.MeshStandardMaterial;
          // Every texture slot, including shader uniforms, not just the common maps
          const uniforms = (m as THREE.ShaderMaterial).uniforms;
          const slots = [...Object.values(std), ...Object.values(uniforms ?? {}).map((u) => u?.value)];
          for (const t of slots) {
            if (t?.isTexture && !t.userData?.shared && t !== this.scene.environment) t.dispose();
          }
          m.dispose();
        }
      }
    });
  }

  private rebuildObstacleGrid(): void {
    this.obstacleGrid.clear();
    const cs = this.obstacleCellSize;
    for (let i = 0; i < this.propObstacles.length; i++) {
      const obs = this.propObstacles[i];
      const pad = obs.r + 3.0;
      const minX = Math.floor((obs.x - pad) / cs);
      const maxX = Math.floor((obs.x + pad) / cs);
      const minZ = Math.floor((obs.z - pad) / cs);
      const maxZ = Math.floor((obs.z + pad) / cs);
      for (let cx = minX; cx <= maxX; cx++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const key = (cx + 128) * 512 + (cz + 128);
          let bucket = this.obstacleGrid.get(key);
          if (!bucket) {
            bucket = [];
            this.obstacleGrid.set(key, bucket);
          }
          bucket.push(obs);
        }
      }
    }
  }

  private getNearbyObstacles(x: number, z: number): WorldObstacle[] | undefined {
    const cs = this.obstacleCellSize;
    const key = (Math.floor(x / cs) + 128) * 512 + (Math.floor(z / cs) + 128);
    return this.obstacleGrid.get(key);
  }

  private buildWorld(mapId: MapId): void {
    // Also dispose cached normal maps that may be detached while on 'low' graphics
    for (let i = 0; i < this.normalBindings.length; i++) {
      this.normalBindings[i].normalMap.dispose();
    }
    this.normalBindings = [];
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      this.disposeObjectTree(child);
    }
    this.lavaPatches = [];
    this.propObstacles = [];
    this.obstacleGrid.clear();
    clearField();
    this.floatingProps = [];
    this.grassInst = null;
    this.grassBases = [];
    this.skyDome = null;
    this.ambientParticles = null;

    const map = MAPS[mapId];
    const isGraveyard = mapId === 'frozen_abyss' || mapId === 'corrupted_void';
    const isDesert = mapId === 'volcanic_wasteland';
    sound.setBiome(mapId);

    this.scene.background = new THREE.Color(map.fogColor);
    // Light coloured atmospheric haze per map that never hides nearby enemies
    this.scene.fog = new THREE.Fog(
      map.fogColor,
      isGraveyard ? 48 : isDesert ? 58 : 62,
      isGraveyard ? 195 : isDesert ? 225 : 235
    );

    this.hemiLight.color.setHex(map.hemiSky);
    this.hemiLight.groundColor.setHex(map.hemiGround);
    this.hemiLight.intensity = map.hemiIntensity * 0.95;

    this.sunLight.color.setHex(map.sunColor);
    this.sunLight.intensity = map.sunIntensity * 1.05;

    // Gentle opposite sky bounce fill so shaded sides & Graveyard silhouettes remain easy to read
    this.rimLight.color.setHex(isDesert ? 0xd9ecff : isGraveyard ? 0x9ec0e8 : 0xbce0f7);
    this.rimLight.intensity = isGraveyard ? 0.92 : 0.72;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const useNormalMaps = this.save.settings.graphicsQuality !== 'low';
    const built = buildStylizedWorld(this.worldGroup, map, maxAniso, useNormalMaps);
    this.skyDome = built.skyDome;
    this.propObstacles = built.obstacles.concat(addLandmarks(this.worldGroup, mapId));
    this.rebuildObstacleGrid();
    // Grim palette: dim and cool every lit surface in the world once
    const grim = new THREE.Color(0x6a6468);
    this.worldGroup.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) {
        const lit = m as THREE.MeshStandardMaterial;
        if (lit.color && !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial && !lit.userData.grim) {
          lit.userData.grim = true;
          lit.color.multiply(grim);
        }
      }
    });
    this.grassInst = built.grassInst;
    this.grassBases = built.grassBases;
    this.ambientParticles = built.ambientParticles;
    this.normalBindings = built.normalBindings;
  }

  /** Keeps directional sun shadow frustum centered on the player & snapped to shadow texels (zero flickering). */
  private updateSnappedSunLight(focusX: number, focusY: number, focusZ: number): void {
    const texelWorld = (SHADOW_FRUSTUM_HALF * 2) / Math.max(256, this.currentShadowMapSize);
    const pr = Math.round((focusX * _sunRight.x + focusY * _sunRight.y + focusZ * _sunRight.z) / texelWorld) * texelWorld;
    const pu = Math.round((focusX * _sunUp.x + focusY * _sunUp.y + focusZ * _sunUp.z) / texelWorld) * texelWorld;
    const pf = focusX * _sunDir.x + focusY * _sunDir.y + focusZ * _sunDir.z;
    _sunTarget.set(
      _sunRight.x * pr + _sunUp.x * pu + _sunDir.x * pf,
      _sunRight.y * pr + _sunUp.y * pu + _sunDir.y * pf,
      _sunRight.z * pr + _sunUp.z * pu + _sunDir.z * pf
    );
    this.sunLight.target.position.copy(_sunTarget);
    this.sunLight.position.copy(_sunTarget).addScaledVector(_sunDir, 42);
  }

  /** Writes all active enemy & boss ground AO contact shadows into 1 instanced draw call. */
  private updateEnemyShadows(): void {
    const count = Math.min(this.enemies.length, MAX_ENEMY_SHADOWS);
    this.enemyShadowInst.count = count;
    for (let i = 0; i < count; i++) {
      const e = this.enemies[i];
      const gy = getTerrainHeightAt(e.x, e.z, this.currentMapId);
      const scale = e.radius * (e.bossId ? 2.85 : 2.5);
      _shPos.set(e.x, gy + 0.06, e.z);
      _shScale.set(scale, scale, 1);
      _shMat.compose(_shPos, _shQuat, _shScale);
      this.enemyShadowInst.setMatrixAt(i, _shMat);
    }
    if (count > 0) this.enemyShadowInst.instanceMatrix.needsUpdate = true;
  }

  private rebuildPlayer(charId: CharacterId): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
      this.disposeObjectTree(this.playerRig.group);
    }
    if (this.playerShadow) this.scene.remove(this.playerShadow);
    if (this.dashRing) {
      this.scene.remove(this.dashRing);
      this.disposeObjectTree(this.dashRing);
    }
    if (this.collectRing) {
      this.scene.remove(this.collectRing);
      this.disposeObjectTree(this.collectRing);
    }

    const ch = CHARACTERS[charId];
    const groundY = getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId);
    this.playerRig = buildPlayerModel(ch);
    this.playerRig.group.position.set(this.playerX, groundY, this.playerZ);
    this.scene.add(this.playerRig.group);

    this.playerShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    this.playerShadow.rotation.x = -Math.PI * 0.5;
    this.playerShadow.scale.set(2.4, 2.4, 1);
    this.playerShadow.position.set(this.playerX, groundY + 0.04, this.playerZ);
    this.scene.add(this.playerShadow);

    this.dashRing = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.44, 28),
      new THREE.MeshBasicMaterial({
        color: ch.accentHex,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.dashRing.rotation.x = -Math.PI * 0.5;
    this.dashRing.position.set(this.playerX, groundY + 0.05, this.playerZ);
    this.scene.add(this.dashRing);

    this.collectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.collectRing.rotation.x = -Math.PI * 0.5;
    this.collectRing.position.set(this.playerX, groundY + 0.06, this.playerZ);
    this.scene.add(this.collectRing);

    if (this.heroRimLight) {
      this.heroRimLight.color.setHex(ch.accentHex);
    }
  }

  private clearEntities(): void {
    clearArsenalEffects(this);
    while (this.entityGroup.children.length > 0) {
      const child = this.entityGroup.children.pop()!;
      this.entityGroup.remove(child);
      this.disposeObjectTree(child);
    }
    while (this.vfxGroup.children.length > 0) {
      const child = this.vfxGroup.children.pop()!;
      this.vfxGroup.remove(child);
      this.disposeObjectTree(child);
    }
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.turrets = [];
    this.gems = [];
    this.particles = [];
    this.slashes = [];
    this.lines = [];
    this.beams = [];
    this.chests = [];
    this.shrines = [];
    this.artifacts = [];
    this.portal = null;
    this.orbVisuals = [];
    this.dmgQueue = [];
  }

  public getNextChestCost(): number {
    // Compounding price: late chests stay a real decision
    return Math.round(30 * Math.pow(1.2, this.chestsOpened) + this.chestsOpened * 18);
  }

  private getNextMapDef(): (typeof MAP_LIST)[number] {
    const idx = MAP_LIST.findIndex((m) => m.id === this.currentMapId);
    return MAP_LIST[(idx + 1) % MAP_LIST.length];
  }

  private generateShrineChoices(): ShrineChoice[] {
    const pool: ShrineChoice[] = [
      { id: 'shrine_dmg', name: 'Wrath of Steel', description: 'All weapons strike harder.', statLabel: '+18% Damage', color: '#f97316', rarity: 'rare', applyKind: 'damage', value: 0.18 },
      { id: 'shrine_spd', name: 'Quicksilver Pulse', description: 'Weapons cycle faster.', statLabel: '+15% Attack Speed', color: '#38bdf8', rarity: 'rare', applyKind: 'attack_speed', value: 0.15 },
      { id: 'shrine_move', name: 'Gale Stride', description: 'Move faster across the arena.', statLabel: '+14% Move Speed', color: '#5eead4', rarity: 'common', applyKind: 'move_speed', value: 0.14 },
      { id: 'shrine_hp', name: 'Vital Chalice', description: 'Increases max HP and heals fully.', statLabel: '+35 Max HP & Heal', color: '#4ade80', rarity: 'rare', applyKind: 'max_hp', value: 35 },
      { id: 'shrine_crit', name: 'Executioner Eye', description: 'Sharper critical strikes.', statLabel: '+10% Crit Chance', color: '#f43f5e', rarity: 'epic', applyKind: 'crit_chance', value: 0.1 },
      { id: 'shrine_critd', name: 'Savage Edge', description: 'Devastating critical hits.', statLabel: '+35% Crit Damage', color: '#fb7185', rarity: 'epic', applyKind: 'crit_dmg', value: 0.35 },
      { id: 'shrine_area', name: 'Expanded Reach', description: 'Larger blasts and weapon arcs.', statLabel: '+18% Area', color: '#c084fc', rarity: 'rare', applyKind: 'area', value: 0.18 },
      { id: 'shrine_pickup', name: 'Lodestone Grace', description: 'Pull gems & gold from farther away.', statLabel: '+35% Pickup Radius', color: '#60a5fa', rarity: 'common', applyKind: 'pickup', value: 0.35 },
      { id: 'shrine_gold', name: 'Gilded Blessing', description: 'Richer coins for chests & meta.', statLabel: '+30% Gold Gain', color: '#fbbf24', rarity: 'rare', applyKind: 'gold', value: 0.3 },
      { id: 'shrine_xp', name: 'Scholar Sigil', description: 'Level up significantly faster.', statLabel: '+22% XP Gain', color: '#a78bfa', rarity: 'rare', applyKind: 'xp', value: 0.22 },
      { id: 'shrine_armor', name: 'Iron Bastion', description: 'Reduce incoming damage & add shield.', statLabel: '+6 Armor · +25 Shield', color: '#cbd5e1', rarity: 'epic', applyKind: 'armor', value: 6 },
      { id: 'shrine_jump', name: 'Skyward Leap', description: 'Higher vaults & extra air jump.', statLabel: '+1 Jump · +12% Force', color: '#7dd3fc', rarity: 'legendary', applyKind: 'jump', value: 1 },
    ];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }

  public selectShrineBoost(id: string): void {
    if (this.phase !== 'shrine') return;
    const choice = this.currentShrineChoices.find((c) => c.id === id);
    if (!choice) return;
    switch (choice.applyKind) {
      case 'damage':
        this.stats.damageMult *= 1 + choice.value;
        break;
      case 'attack_speed':
        this.stats.attackSpeedMult *= 1 + choice.value;
        break;
      case 'move_speed':
        this.stats.moveSpeed *= 1 + choice.value;
        break;
      case 'max_hp':
        this.stats.maxHp += choice.value;
        this.stats.hp = this.stats.maxHp;
        break;
      case 'crit_chance':
        this.stats.critChance = Math.min(0.95, this.stats.critChance + choice.value);
        break;
      case 'crit_dmg':
        this.stats.critDamage += choice.value;
        break;
      case 'area':
        this.stats.areaMult *= 1 + choice.value;
        break;
      case 'pickup':
        this.stats.pickupRadius *= 1 + choice.value;
        break;
      case 'gold':
        this.stats.goldMult *= 1 + choice.value;
        break;
      case 'xp':
        this.stats.xpMult *= 1 + choice.value;
        break;
      case 'armor':
        this.stats.armor += choice.value;
        this.stats.maxShield += 25;
        this.stats.shield = Math.min(this.stats.maxShield, this.stats.shield + 25);
        break;
      case 'shield':
        this.stats.maxShield += choice.value;
        this.stats.shield = this.stats.maxShield;
        break;
      case 'jump':
        this.stats.maxJumps = (this.stats.maxJumps ?? 1) + 1;
        this.stats.jumpForce = (this.stats.jumpForce ?? 15.8) * 1.12;
        break;
    }
    this.showBanner(choice.name, choice.statLabel, choice.color);
    this.triggerFlash(choice.color, 0.2);
    sound.playEvolution();
    this.currentShrineChoices = [];
    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  private spawnPortal(): void {
    if (this.portal) return;
    const nextMap = this.getNextMapDef();
    const a = Math.atan2(-this.playerFacingZ, -this.playerFacingX) + Math.PI; // ahead of hero
    let px = this.playerX + Math.cos(a) * 18;
    let pz = this.playerZ + Math.sin(a) * 18;
    const r = Math.hypot(px, pz);
    const maxR = getArenaRadiusAtAngle(Math.atan2(pz, px), this.currentMapId) - 6;
    if (r > maxR) {
      px *= maxR / r;
      pz *= maxR / r;
    }
    const groundY = getTerrainHeightAt(px, pz, this.currentMapId);
    const group = new THREE.Group();
    group.position.set(px, groundY, pz);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x262936,
      roughness: 0.32,
      metalness: 0.78,
      emissive: nextMap.accentHex,
      emissiveIntensity: 0.28,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.28, 10, 28), frameMat);
    arch.position.y = 2.6;
    group.add(arch);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.75, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({ color: hdrColor(nextMap.accentHex, 1.75), transparent: true, opacity: 0.92 })
    );
    ring.position.y = 2.6;
    group.add(ring);

    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 28),
      new THREE.MeshBasicMaterial({
        color: hdrColor(nextMap.accentHex, 1.45),
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      })
    );
    vortex.position.y = 2.6;
    group.add(vortex);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 3.1, 0.34, 20),
      new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.6, metalness: 0.4 })
    );
    base.position.y = 0.17;
    group.add(base);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.5, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: nextMap.accentHex,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 13;
    group.add(beam);

    this.entityGroup.add(group);
    this.portal = { group, vortex, ring, beam, x: px, z: pz, nextMapId: nextMap.id };
  }

  private startFinalSwarm(reason: 'boss' | 'timer'): void {
    if (this.finalSwarmActive || this.currentMode === 'boss_rush') return;
    this.finalSwarmActive = true;
    this.finalSwarmTime = 0;
    this.lastSwarmTier = 0;
    sound.setIntensity('boss');
    this.triggerFlash('#f43f5e', 0.28);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
    this.spawnPortal();
    const nextMap = this.getNextMapDef();
    this.showBanner(
      'FINAL SWARM',
      reason === 'boss'
        ? `Boss felled! Enemies surge stronger every minute · Portal to ${nextMap.name} opened!`
        : `Time expired! Enemies surge stronger every minute · Portal to ${nextMap.name} opened!`,
      '#f43f5e'
    );
    // Burst initial swarm wave right around the arena
    for (let i = 0; i < 6; i++) {
      this.spawnEnemy(this.rollEnemyType(Math.max(4, this.stageTime / 60)));
    }
  }

  private advanceToNextMap(): void {
    if (!this.portal) return;
    const nextMap = MAPS[this.portal.nextMapId];
    this.stage += 1;
    this.stageTime = 0;
    this.finalSwarmActive = false;
    this.finalSwarmTime = 0;
    this.lastSwarmTier = 0;
    this.bossSpawnIndex = 0;
    this.arenaEventTimer = 68;
    this.arenaEventCount = 0;
    this.eliteTimer = (this.currentMode === 'boss_rush' ? 35 : 52) * (this.activeMutators.has('blood_moon') ? 0.75 : 1);
    this.artifactTimer = this.activeMutators.has('artifact_storm') ? 14 : 28 + Math.random() * 10;
    resetExpansionForStage(false);
    this.currentMapId = nextMap.id;
    this.clearEntities();
    this.buildWorld(nextMap.id);
    this.playerX = 0;
    this.playerZ = 0;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerInvuln = 1.6;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + Math.round(this.stats.maxHp * 0.35));
    const groundY = getTerrainHeightAt(0, 0, this.currentMapId);
    this.prevGroundY = groundY;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
    this.peakAirHeight = 0;
    this.camYaw = this.playerRotY;
    this.camFocusX = 0;
    this.camFocusZ = 0;
    this.camFollowBaseY = groundY;
    this.camDistCur = 13.0;
    this.playerRig.group.position.set(0, groundY, 0);
    this.playerShadow.position.set(0, groundY + 0.04, 0);
    if (this.currentMode === 'classic' || this.currentMode === 'challenge' || this.currentMode === 'daily') {
      const stageLen =
        this.currentMode === 'classic' ? RUN_LENGTH_SECONDS[this.save.selectedRunLength].seconds : 360;
      this.targetTime = this.runTime + stageLen;
      this.nextBossTime = Math.round(stageLen * 0.55);
    } else {
      this.nextBossTime = 150;
    }
    this.spawnTimer = 1.65;
    this.chestTimer = 28;
    this.shrineTimer = 26;
    this.spawnChest(-13, 11);
    this.spawnShrine(14, -12, 'damage');
    this.spawnArtifact(-10, -8, pickRandomArtifact());
    this.spawnArtifact(11, 9, pickRandomArtifact());
    // Fresh opening wave — spawns ramp up again from scratch with modest per-stage difficulty bump
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy('swarmer', 22 + Math.random() * 6);
    }
    sound.setIntensity('calm');
    sound.playVictory();
    this.triggerFlash(nextMap.accent, 0.35);
    this.showBanner(`Stage ${this.stage}: ${nextMap.name}`, 'Entered the portal · Spawns reset with tougher foes!', nextMap.accent);
    this.emitHud();
  }

  // --- Spawning ---
  private spawnEnemy(type: EnemyType, distOverride?: number, xOverride?: number, zOverride?: number): EnemyEntity | null {
    const hardCap = this.save.settings.graphicsQuality === 'low' ? 95 : this.finalSwarmActive ? 180 : 155;
    if (this.enemies.length >= hardCap) return null;

    const def = ENEMY_ARCHETYPES[type];
    if (!def) return null;
    const diff = DIFFICULTY_MULT[this.save.selectedDifficulty];
    const minutes = this.stageTime / 60;
    // Gentle early ramp during the first 45 seconds of every stage before hitting full pace
    const earlyRamp = Math.min(1, this.stageTime / 45);
    // Modest per-stage difficulty step so later stages feel richer without starting flooded
    const stageHpMult = 1 + (this.stage - 1) * 0.16;
    const stageDmgMult = 1 + (this.stage - 1) * 0.08;
    const swarmMins = this.finalSwarmActive ? this.finalSwarmTime / 60 : 0;
    const swarmTier = this.finalSwarmActive ? Math.floor(swarmMins) : 0;
    const swarmHpMult = this.finalSwarmActive ? 1 + swarmTier * 0.45 + swarmMins * 0.25 : 1;
    const swarmDmgMult = this.finalSwarmActive ? 1 + swarmTier * 0.25 + swarmMins * 0.12 : 1;
    const hpScale =
      (0.76 + 0.24 * earlyRamp + minutes * 0.52 + minutes * minutes * 0.08 + this.stats.curse * 0.15) *
      diff.hp *
      stageHpMult *
      swarmHpMult;
    const dmgScale = (0.8 + 0.2 * earlyRamp + minutes * 0.12) * diff.dmg * stageDmgMult * swarmDmgMult;

    let x = xOverride;
    let z = zOverride;
    if (x === undefined || z === undefined) {
      const a = Math.random() * Math.PI * 2;
      const dist = distOverride ?? 25 + Math.random() * 11;
      x = this.playerX + Math.cos(a) * dist;
      z = this.playerZ + Math.sin(a) * dist;
      const r = Math.hypot(x, z);
      const maxR = getArenaRadiusAtAngle(Math.atan2(z, x), this.currentMapId) - 2.2;
      if (r > maxR) {
        const s = maxR / r;
        x *= s;
        z *= s;
      }
    }

    const eGroundY = getTerrainHeightAt(x, z, this.currentMapId);
    const bundle = buildEnemyModel(type);
    bundle.group.position.set(x, eGroundY, z);
    this.entityGroup.add(bundle.group);

    const mutHpMult = this.activeMutators.has('artifact_storm') ? 1.2 : 1.0;
    const mutDmgMult = this.activeMutators.has('greed_tax') ? 1.25 : 1.0;
    const mutSpeedMult = this.activeMutators.has('overclock') ? 1.22 : 1.0;
    const swarmSpdMult = this.finalSwarmActive ? 1 + Math.min(0.65, (this.finalSwarmTime / 60) * 0.12) : 1;
    const speedBonus =
      (this.currentMode === 'challenge' ? 1.35 : this.currentMode === 'daily' ? 1.15 : 1.0) *
      mutSpeedMult *
      swarmSpdMult;

    if (!this.save.discoveredEnemies.includes(type)) {
      this.save.discoveredEnemies.push(type);
    }

    const e: EnemyEntity = {
      id: this.enemyUid++,
      type,
      x,
      z,
      vx: 0,
      vz: 0,
      rotY: 0,
      hp: Math.round(def.baseHp * hpScale * mutHpMult),
      maxHp: Math.round(def.baseHp * hpScale * mutHpMult),
      speed: def.speed * speedBonus * (0.7 + 0.3 * earlyRamp),
      damage: Math.round(def.damage * dmgScale * mutDmgMult),
      radius: def.radius,
      xp: def.xp,
      gold: def.gold,
      bundle,
      hitFlash: 0,
      freezeTimer: 0,
      aiTimer: 1.5 + Math.random() * 2,
      state: 'chase',
      chargeDirX: 0,
      chargeDirZ: 1,
      phase: 1,
      animSeed: Math.random() * Math.PI * 2,
    };
    e.bundle.group.traverse((o) => { o.castShadow = false; });
    this.enemies.push(e);
    if (this.stageTime > 100 && Math.random() < Math.min(0.08, this.stageTime / 6000)) makeElite(e);
    return e;
  }

  private spawnBoss(bossId: BossId): void {
    const def = BOSSES[bossId];
    const diff = DIFFICULTY_MULT[this.save.selectedDifficulty];
    const scale = (1 + this.bossesDefeated * 0.45 + this.stats.curse * 0.15) * diff.hp;

    const a = Math.random() * Math.PI * 2;
    let x = this.playerX + Math.cos(a) * 26;
    let z = this.playerZ + Math.sin(a) * 26;
    const r = Math.hypot(x, z);
    const maxR = getArenaRadiusAtAngle(Math.atan2(z, x), this.currentMapId) - 6.0;
    if (r > maxR) {
      x *= maxR / r;
      z *= maxR / r;
    }

    const bGroundY = getTerrainHeightAt(x, z, this.currentMapId);
    const bundle = buildBossModel(bossId);
    bundle.group.position.set(x, bGroundY, z);
    this.entityGroup.add(bundle.group);

    if (!this.save.discoveredBosses.includes(bossId)) {
      this.save.discoveredBosses.push(bossId);
    }

    const e: EnemyEntity = {
      id: this.enemyUid++,
      type: 'miniboss',
      bossId,
      x,
      z,
      vx: 0,
      vz: 0,
      rotY: 0,
      hp: Math.round(def.baseHp * scale),
      maxHp: Math.round(def.baseHp * scale),
      speed: def.speed,
      damage: Math.round(def.damage * diff.dmg),
      radius: def.radius,
      xp: def.xp,
      gold: def.gold,
      bundle,
      hitFlash: 0,
      freezeTimer: 0,
      aiTimer: 2.8,
      state: 'chase',
      chargeDirX: 0,
      chargeDirZ: 1,
      phase: 1,
      animSeed: 0,
    };
    this.enemies.push(e);
    this.bossTookDamage = false;
    sound.playBossHorn();
    sound.setIntensity('boss');
    this.triggerFlash('#f43f5e');
    this.showBanner(def.name, def.title, '#f43f5e');
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
  }

  private spawnGem(x: number, z: number, value: number, kind: GemEntity['kind']): void {
    if (this.gems.length > 260 && kind === 'xp') {
      // Merge into nearest existing XP gem so we never drop frames!
      const g = this.gems[0];
      g.value += value;
      return;
    }

    const group = new THREE.Group();
    group.position.set(x, getTerrainHeightAt(x, z, this.currentMapId), z);

    let color = 0x06b6d4; // vivid cyan XP pickup, clearly distinct from natural scenery
    let scale = 1.0;
    let showBeam = false;
    if (kind === 'xp') {
      if (value >= 40) {
        color = 0xfacc15;
        scale = 1.28;
        showBeam = true;
      } else if (value >= 14) {
        color = 0x34d399;
        scale = 1.1;
      } else {
        color = 0x06b6d4;
        scale = 0.92;
      }
    } else if (kind === 'gold') {
      color = 0xf59e0b;
      scale = 1.0;
    } else if (kind === 'heal') {
      color = 0x22c55e;
      scale = 1.12;
      showBeam = true;
    } else {
      color = 0x38bdf8;
      scale = 1.24;
      showBeam = true;
    }

    // Subtle ground ring so compact pickups stay crisp & readable on grass, sand, and soil
    const haloMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: kind === 'xp' ? 0.58 : 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(this.gemHaloGeo, haloMat);
    halo.rotation.x = -Math.PI * 0.5;
    halo.position.y = 0.04;
    halo.scale.setScalar(scale);
    group.add(halo);

    // Compact faceted pickup gem / coin + bright inner glint
    const crystalGroup = new THREE.Group();
    crystalGroup.position.y = 0.42;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: kind === 'magnet' ? 1.85 : kind === 'xp' ? 1.4 : kind === 'heal' ? 1.45 : 0.85,
      roughness: kind === 'gold' ? 0.18 : 0.08,
      metalness: kind === 'gold' ? 0.92 : 0.18,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(kind === 'gold' ? this.coinGeo : this.gemGeo, mat);
    if (kind === 'xp') {
      mesh.scale.set(scale * 0.9, scale * 1.18, scale * 0.9);
    } else {
      mesh.scale.setScalar(scale);
    }
    crystalGroup.add(mesh);

    if (kind === 'xp' || kind === 'magnet' || kind === 'heal') {
      const core = new THREE.Mesh(
        this.gemCoreGeo,
        new THREE.MeshBasicMaterial({ color: hdrColor(0xffffff, 1.85) })
      );
      core.scale.setScalar(scale * 0.85);
      crystalGroup.add(core);
    }
    group.add(crystalGroup);

    if (showBeam) {
      const beam = new THREE.Mesh(
        this.gemBeamGeo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = 0.72;
      beam.scale.set(scale * 0.8, 1, scale * 0.8);
      group.add(beam);
    }

    this.entityGroup.add(group);
    this.gems.push({
      mesh: group,
      crystal: crystalGroup,
      halo,
      x,
      z,
      value,
      kind,
      magnetized: false,
      bobSeed: Math.random() * Math.PI * 2,
    });
  }

  private spawnChest(x: number, z: number, free = false): void {
    const { group, lid, beam } = buildChestModel();
    group.position.set(x, getTerrainHeightAt(x, z, this.currentMapId), z);
    this.entityGroup.add(group);
    this.chests.push({
      id: `chest_${this.enemyUid++}`,
      group,
      lid,
      beam,
      x,
      z,
      free,
      opened: false,
      openAnim: 0,
    });
  }

  private spawnShrine(x: number, z: number, kind: ShrineEntity['kind']): void {
    const color = kind === 'heal' ? 0x4ade80 : kind === 'damage' ? 0xf97316 : 0x38bdf8;
    const { group, crystal, ring } = buildShrineModel(color);
    group.position.set(x, getTerrainHeightAt(x, z, this.currentMapId), z);
    const fillDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.1, 32),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    fillDisc.rotation.x = -Math.PI * 0.5;
    fillDisc.position.y = 0.12;
    fillDisc.scale.setScalar(0.02);
    group.add(fillDisc);
    this.entityGroup.add(group);
    this.shrines.push({
      id: `shrine_${this.enemyUid++}`,
      group,
      crystal,
      ring,
      fillDisc,
      x,
      z,
      kind,
      progress: 0,
      used: false,
    });
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    const maxParticles = this.save.settings.graphicsQuality === 'low' ? 65 : 140;
    const room = maxParticles - this.particles.length;
    if (room <= 0) return;
    let mat = this.particleMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      mat.userData.shared = true;
      this.particleMatCache.set(color, mat);
    }
    const spawnCount = Math.min(count, room);
    for (let i = 0; i < spawnCount; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.7) * speed;
      const s = 0.55 + Math.random() * 0.75;
      mesh.scale.setScalar(s);
      this.vfxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * sp,
        vy: 2.5 + Math.random() * speed * 0.65,
        vz: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        scale0: s,
        gravity: 16,
      });
    }
  }

  private spawnSlashRing(x: number, z: number, color: number, innerR: number, outerR: number, expandTo: number, life = 0.28, y = 0.22): void {
    if (this.slashes.length >= 42) {
      const oldest = this.slashes.shift()!;
      this.vfxGroup.remove(oldest.mesh);
      this.disposeObjectTree(oldest.mesh);
    }
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(x, Math.max(y, getTerrainHeightAt(x, z, this.currentMapId) + 0.18), z);
    this.vfxGroup.add(mesh);
    this.slashes.push({ mesh, life, maxLife: life, expandTo, spin: 0 });
  }

  private spawnArcSlash(x: number, z: number, angle: number, color: number, radius: number, life = 0.22): void {
    if (this.slashes.length >= 42) {
      const oldest = this.slashes.shift()!;
      this.vfxGroup.remove(oldest.mesh);
      this.disposeObjectTree(oldest.mesh);
    }
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.52, radius, 18, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.rotation.z = angle;
    mesh.position.set(x, getTerrainHeightAt(x, z, this.currentMapId) + this.playerY + 0.95, z);
    this.vfxGroup.add(mesh);
    this.slashes.push({ mesh, life, maxLife: life, expandTo: 1.25, spin: 3.5 });
  }

  private spawnLightningLine(points: THREE.Vector3[], color: number): void {
    if (this.lines.length >= 24) {
      const oldest = this.lines.shift()!;
      this.vfxGroup.remove(oldest.line);
      this.disposeObjectTree(oldest.line);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.vfxGroup.add(line);
    this.lines.push({ line, life: 0.16, maxLife: 0.16 });
  }

  private showBanner(title: string, subtitle: string, accent: string): void {
    this.banner = { id: this.bannerUid++, title, subtitle, accent, timer: 2.5 };
  }

  private triggerFlash(color: string, duration = 0.24): void {
    this.flash = { id: this.flashUid++, color, timer: duration };
  }

  private pushDmgNumber(x: number, y: number, z: number, amount: number, crit: boolean, heal = false, color?: string): void {
    if (!this.save.settings.showDamageNumbers || this.dmgQueue.length > 36) return;
    this.dmgQueue.push({
      id: this.dmgUid++,
      text: heal ? `+${Math.round(amount)}` : `${Math.round(amount)}`,
      wx: x + (Math.random() - 0.5) * 0.6,
      wy: y,
      wz: z + (Math.random() - 0.5) * 0.6,
      life: 0.65,
      crit,
      heal,
      color,
    });
  }

  // --- Combat Helpers ---
  private findNearestEnemy(x: number, z: number, maxRange: number, exclude?: Set<number>): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (exclude && exclude.has(e.id)) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDmg: number,
    weaponId: WeaponId | undefined,
    knockback = 0,
    fromX = this.playerX,
    fromZ = this.playerZ,
    isCritOverride?: boolean
  ): void {
    if (e.hp <= 0) return;

    const effCritChance = this.stats.critChance + (this.isSynergyActive('shadow') ? 0.12 : 0);
    const effCritDmg = this.stats.critDamage + (this.isSynergyActive('shadow') ? 0.25 : 0);
    const isCrit = isCritOverride ?? Math.random() < Math.min(1, effCritChance);
    // Overcrit: crit chance above 100% rolls a secondary Super Crit!
    const isSuperCrit =
      isCrit &&
      effCritChance > 1.0 &&
      Math.random() < Math.min(1, effCritChance - 1.0);
    const critMult = isSuperCrit ? effCritDmg * 1.6 : isCrit ? effCritDmg : 1;
    let dmg = rawDmg * this.getEffectiveDamageMult() * critMult;

    // Shielded enemies halve frontal hits!
    if (e.type === 'shielded') {
      const toHitX = fromX - e.x;
      const toHitZ = fromZ - e.z;
      const fX = Math.sin(e.rotY);
      const fZ = Math.cos(e.rotY);
      const dot = (toHitX * fX + toHitZ * fZ) / Math.max(0.001, Math.hypot(toHitX, toHitZ));
      if (dot > 0.35) {
        dmg *= 0.48;
      }
    }

    // Frozen targets take bonus shatter damage (boosted by Frost synergy!)
    if (e.freezeTimer > 0) dmg *= this.isSynergyActive('frost') ? 1.45 : 1.25;

    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    e.hitFlash = 0.1;

    // Heavy strikes get a compact impact burst, throttled globally to protect frame time.
    if (dmg >= Math.max(55, e.maxHp * 0.075) && this.runTime - this.lastImpactVfxTime > 0.16) {
      this.lastImpactVfxTime = this.runTime;
      const impactColor = isSuperCrit ? 0xe879f9 : isCrit ? 0xfbbf24 : 0xffffff;
      this.spawnBurst(e.x, e.bossId ? 2.8 : 1.15, e.z, impactColor, e.bossId ? 12 : 5, e.bossId ? 7 : 4.5);
      this.spawnSlashRing(e.x, e.z, impactColor, 0.2, e.bossId ? 1.15 : 0.48, 2.4, 0.16, e.bossId ? 2.7 : 0.18);
      this.shakeIntensity = Math.max(this.shakeIntensity, e.bossId ? 0.16 : 0.045);
    }

    // Make high-value hits readable without flooding the arena with effects.
    // A short global cooldown keeps multi-projectile weapons performant.
    if (isCrit && this.runTime - this.lastCritVfxTime > 0.12) {
      this.lastCritVfxTime = this.runTime;
      const critColor = isSuperCrit ? 0xe879f9 : 0xfbbf24;
      this.spawnSlashRing(
        e.x,
        e.z,
        critColor,
        0.35,
        isSuperCrit ? 1.15 : 0.82,
        isSuperCrit ? 2.9 : 2.15,
        isSuperCrit ? 0.28 : 0.2,
        e.bossId ? 3.35 : 0.28
      );
      if (isSuperCrit) {
        this.spawnBurst(e.x, e.bossId ? 3.2 : 1.25, e.z, critColor, 8, 5.5);
        this.triggerFlash('#e879f9', 0.1);
      }
    }

    if (dmg > this.highestHit) this.highestHit = dmg;
    if (dmg > this.save.stats.highestDamage) this.save.stats.highestDamage = dmg;
    if ((isSuperCrit || (isCrit && dmg >= 250)) && this.runTime - this.lastMassiveHitTime > 6) {
      this.lastMassiveHitTime = this.runTime;
      this.showBanner(
        isSuperCrit ? 'Super Overcrit!' : 'Massive Hit!',
        `${dmg.toLocaleString()} Critical Damage`,
        isSuperCrit ? '#e879f9' : '#fbbf24'
      );
    }

    if (weaponId) {
      const w = this.activeWeapons.find((x) => x.id === weaponId);
      if (w) w.totalDamage += dmg;
    }

    if (this.stats.lifeSteal > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + dmg * this.stats.lifeSteal);
    }

    const kbMult = this.isSynergyActive('strike') ? 1.18 : 1;
    if (knockback > 0 && !e.bossId) {
      const dx = e.x - fromX;
      const dz = e.z - fromZ;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const resist = e.type === 'brute' || e.type === 'miniboss' ? 0.3 : 1;
      e.vx += (dx / len) * knockback * kbMult * resist;
      e.vz += (dz / len) * knockback * kbMult * resist;
    }

    this.pushDmgNumber(
      e.x,
      e.bossId ? 3.8 : 2.1,
      e.z,
      dmg,
      isCrit,
      false,
      isSuperCrit ? '#e879f9' : e.freezeTimer > 0 ? '#a5f3fc' : undefined
    );
    sound.playHit(isCrit);

    if (e.hp <= 0) {
      this.killEnemy(e, weaponId);
    }
  }

  private killEnemy(e: EnemyEntity, weaponId?: WeaponId): void {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.entityGroup.remove(e.bundle.group);
    this.disposeObjectTree(e.bundle.group);
    onKill(this, e);
    passiveKill(this);
    celebrateKill(this, e);
    shatter(this, e);

    this.kills += 1;
    this.killStreak += 1;
    this.killStreakTimer = 3.2;
    this.save.stats.totalKills += 1;
    if (!e.bossId) {
      if (!this.save.stats.enemyKills) this.save.stats.enemyKills = {};
      this.save.stats.enemyKills[e.type] = (this.save.stats.enemyKills[e.type] || 0) + 1;
    }
    if (weaponId) {
      const wName = WEAPONS[weaponId].name;
      this.save.stats.weaponKills[wName] = (this.save.stats.weaponKills[wName] || 0) + 1;
    }

    // Overdrive Surge charge (fills automatically during combat!)
    if (this.overdriveTimer <= 0) {
      this.overdriveCharge = Math.min(
        1,
        this.overdriveCharge + (e.bossId ? 0.28 : e.type === 'elite' || e.type === 'miniboss' ? 0.12 : 0.024)
      );
      if (this.overdriveCharge >= 1) {
        this.overdriveCharge = 0;
        this.overdriveTimer = 5.0;
        this.showBanner('Overdrive Surge!', '+35% Haste · +25% DMG · +50% Pickup', '#fbbf24');
        this.triggerFlash('#fbbf24', 0.22);
        this.spawnSlashRing(this.playerX, this.playerZ, 0xfbbf24, 0.8, 10, 1.2, 0.45);
        sound.playEvolution();
      }
    }

    if (
      this.killStreak === 15 ||
      this.killStreak === 30 ||
      this.killStreak === 50 ||
      this.killStreak === 75 ||
      this.killStreak === 100
    ) {
      this.showBanner(`${this.killStreak} Kill Streak!`, 'Momentum surges through the arena', '#38bdf8');
      this.triggerFlash('#38bdf8', 0.16);
      sound.playStreak();
    }

    const color = e.bossId ? BOSSES[e.bossId].accentHex : ENEMY_ARCHETYPES[e.type].accentHex;
    this.spawnBurst(e.x, e.bossId ? 2.2 : 0.9, e.z, color, e.bossId ? 36 : 9, e.bossId ? 14 : 7.5);
    sound.playKill();

    // Splitter spawns two nimble swarmers on death
    if (e.type === 'splitter' && !e.bossId && this.enemies.length < 135) {
      this.spawnSlashRing(e.x, e.z, color, 0.25, 2.2, 1.2, 0.24);
      this.spawnEnemy('swarmer', undefined, e.x + 1.1, e.z + 0.5);
      this.spawnEnemy('swarmer', undefined, e.x - 1.1, e.z - 0.5);
    }

    // Drops
    if (e.bossId) {
      this.bossesDefeated += 1;
      this.save.stats.bossesDefeated += 1;
      if (!this.save.stats.bossKills) this.save.stats.bossKills = {};
      this.save.stats.bossKills[e.bossId] = (this.save.stats.bossKills[e.bossId] || 0) + 1;
      if (!this.bossTookDamage) {
        this.save.stats.noHitBoss += 1;
      }
      sound.setIntensity(this.enemies.some((x) => Boolean(x.bossId)) ? 'boss' : 'intense');
      this.triggerFlash('#fbbf24', 0.3);
      this.spawnChest(e.x, e.z, true);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        this.spawnGem(e.x + Math.cos(a) * 2.5, e.z + Math.sin(a) * 2.5, Math.round(e.xp / 10), 'xp');
      }
      this.coinsEarned += Math.round(e.gold * this.stats.goldMult * DIFFICULTY_MULT[this.save.selectedDifficulty].coins);
      this.shardsEarned += 5;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.7);
      this.hitstopTimer = 0.08;
      cgHappyTime();

      if (!this.finalSwarmActive && this.currentMode !== 'boss_rush') {
        this.spawnArtifact(e.x + 1.2, e.z - 0.8, pickRandomArtifact());
        this.startFinalSwarm('boss');
      } else {
        this.spawnArtifact(e.x + 1.2, e.z - 0.8, pickRandomArtifact());
        this.showBanner('Boss Defeated!', 'Bonus chest & artifact dropped!', '#fbbf24');
      }
    } else if (e.type === 'elite' || e.type === 'miniboss') {
      this.spawnChest(e.x, e.z, true);
      this.spawnGem(e.x + 0.5, e.z, e.xp, 'xp');
      if (Math.random() < 0.6) {
        this.spawnArtifact(e.x - 0.8, e.z + 0.6, pickRandomArtifact());
      }
      this.coinsEarned += Math.round(e.gold * this.getEffectiveGoldMult());
      this.shardsEarned += 1;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
      this.triggerFlash('#fbbf24', 0.16);
    } else {
      this.spawnGem(e.x, e.z, e.xp, 'xp');
      const effLuck = this.getEffectiveLuck();
      // Balanced gold drop rate so early chests (25g+) are reliably affordable
      if (Math.random() < Math.min(0.85, 0.48 * effLuck)) {
        const goldVal = Math.max(2, Math.round((e.gold + Math.floor(this.level * 0.45)) * this.getEffectiveGoldMult()));
        this.spawnGem(e.x + 0.4, e.z - 0.3, goldVal, 'gold');
      } else if (Math.random() < 0.02 * effLuck && this.artifacts.length < 3) {
        this.spawnArtifact(e.x - 0.3, e.z + 0.35, pickRandomArtifact());
      }
    }

    // Volatile Echo explosive kills
    if (this.stats.explosiveKills > 0) {
      const blastR = 2.8 + this.stats.explosiveKills * 0.45;
      const blastDmg = 18 * this.stats.explosiveKills;
      this.spawnSlashRing(e.x, e.z, 0xfb923c, 0.4, blastR, 1.05, 0.22);
      const targets = this.enemies.filter(
        (other) => other.hp > 0 && Math.hypot(other.x - e.x, other.z - e.z) <= blastR + other.radius
      );
      for (let i = 0; i < targets.length; i++) {
        this.damageEnemy(targets[i], blastDmg, weaponId, 2.5, e.x, e.z, false);
      }
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.playerInvuln > 0 || this.phase !== 'playing') return;
    const effArmor = Math.min(0.72, this.stats.armor + (this.isSynergyActive('tech') ? 0.1 : 0));
    const glassMult = this.activeMutators.has('glass_cannon') ? 1.35 : 1.0;
    let dmg = Math.max(2, Math.round(rawDmg * glassMult * (1 - effArmor)));

    if (this.enemies.some((x) => Boolean(x.bossId))) {
      this.bossTookDamage = true;
    }

    if (this.stats.shield > 0) {
      const absorbed = Math.min(this.stats.shield, dmg);
      this.stats.shield -= absorbed;
      dmg -= absorbed;
      this.stats.shieldRegenTimer = 5.0;
    }

    if (dmg > 0) {
      this.stats.hp = Math.max(0, this.stats.hp - dmg);
      this.playerHitFlash = 0.22;
      this.playerInvuln = 0.55;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
      if (dmg >= 10) this.triggerFlash('#ef4444', 0.14);
      sound.playPlayerHurt();
      this.pushDmgNumber(this.playerX, 2.4, this.playerZ, dmg, false, false, '#f87171');
    }

    if (this.stats.hp <= 0) {
      this.finishRun(false);
    }
  }

  private gainXp(amount: number): void {
    const gained = amount * this.getEffectiveXpMult();
    this.xp += gained;
    this.totalXpCollected += gained;
    this.xpCombo = Math.min(18, this.xpCombo + 1);
    this.xpComboTimer = 0.85;
    if (this.tutorialActive && this.tutorialXpCount < 3) {
      this.tutorialXpCount += 1;
      if (this.tutorialStep === 3) this.advanceTutorial();
    }
    sound.playXp(this.xpCombo);

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = getXpForNextLevel(this.level);
      this.levelUpQueue += 1;
      this.spawnSlashRing(this.playerX, this.playerZ, 0xfbbf24, 0.6, 4.5, 1.4, 0.45);
      this.spawnBurst(this.playerX, 1.2, this.playerZ, 0xfbbf24, 16, 9);
      this.triggerFlash('#fbbf24', 0.2);
      sound.playLevelUp();
    }

    if (this.levelUpQueue > 0 && this.phase === 'playing') {
      this.currentChoices = generateUpgradeChoices(
        this.activeWeapons,
        this.stats,
        this.level,
        this.banishedKeys,
        this.currentCharId
      );
      this.phase = 'levelup';
      this.emitHud();
    }
  }

  private triggerAttackAnim(dur = 0.3): void {
    this.swingDur = Math.max(0.18, dur);
    this.swingAnim = this.swingDur;
    if (this.playerRig?.body) {
      this.playerRig.body.userData.attackSeq = (this.playerRig.body.userData.attackSeq ?? 0) + 1;
      const playAttackNow = this.playerRig.body.userData.playAttackNow as (() => void) | undefined;
      playAttackNow?.();
    }
  }

  // --- Weapons Firing ---
  private fireWeapon(w: ActiveWeaponState): void {
    const def = WEAPONS[w.id];
    const count = def.baseCount + w.extraCount + this.getEffectiveExtraProjectiles();
    const dmg = def.baseDamage * w.damageMult;
    const area = def.baseArea * w.areaMult * this.getEffectiveAreaMult();
    const range = def.baseRange * this.stats.rangeMult * (this.isSynergyActive('arcane') ? 1.18 : 1);
    const launchBaseY = getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId) + this.playerY;

    if (fireArsenal(this, w, dmg, count, area, range)) return;

    switch (w.id) {
      case 'thunder_hammer': {
        this.triggerAttackAnim(0.35);
        sound.playHammer();
        const hitX = this.playerX + this.playerFacingX * 1.9;
        const hitZ = this.playerZ + this.playerFacingZ * 1.9;
        this.spawnSlashRing(hitX, hitZ, 0xfbbf24, 0.5, area, 1.15, 0.3);
        this.spawnBurst(hitX, getTerrainHeightAt(hitX, hitZ, this.currentMapId) + 0.4, hitZ, 0xfbbf24, 12, 8);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e) continue;
          if (Math.hypot(e.x - hitX, e.z - hitZ) <= area + e.radius) {
            this.damageEnemy(e, dmg, w.id, 11, hitX, hitZ);
          }
        }
        if (count > 1) {
          // Shockwave slam behind too
          const hx2 = this.playerX - this.playerFacingX * 2.2;
          const hz2 = this.playerZ - this.playerFacingZ * 2.2;
          this.spawnSlashRing(hx2, hz2, 0xf59e0b, 0.5, area * 0.85, 1.1, 0.28);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (!e) continue;
            if (Math.hypot(e.x - hx2, e.z - hz2) <= area * 0.85 + e.radius) {
              this.damageEnemy(e, dmg * 0.85, w.id, 9, hx2, hz2);
            }
          }
        }
        break;
      }

      case 'arcane_orb': {
        // Orbiting orbs deal continuous contact hits in updateOrbVisuals()
        break;
      }

      case 'void_scythe': {
        this.triggerAttackAnim(0.28);
        sound.playSlash();
        const isEvo = w.evolved === 'frozen_reaper';
        const baseAngle = Math.atan2(this.playerFacingZ, this.playerFacingX);
        const swings = isEvo ? Math.max(2, count) : count;
        for (let s = 0; s < swings; s++) {
          const ang = baseAngle + (s * Math.PI * 2) / swings;
          this.spawnArcSlash(this.playerX, this.playerZ, -ang, isEvo ? 0x67e8f9 : 0xc084fc, range * w.areaMult * this.stats.areaMult, 0.25);
        }
        const hitR = range * w.areaMult * this.stats.areaMult;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e) continue;
          const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
          if (d > hitR + e.radius) continue;
          if (isEvo || swings >= 2) {
            this.damageEnemy(e, dmg, w.id, 6);
            if (isEvo) e.freezeTimer = Math.max(e.freezeTimer, 1.5);
          } else {
            const dirX = (e.x - this.playerX) / Math.max(0.01, d);
            const dirZ = (e.z - this.playerZ) / Math.max(0.01, d);
            if (dirX * this.playerFacingX + dirZ * this.playerFacingZ > -0.15) {
              this.damageEnemy(e, dmg, w.id, 6);
            }
          }
        }
        break;
      }

      case 'bone_lash':
      case 'reaping_cross': {
        this.triggerAttackAnim(0.25);
        const facing = Math.atan2(this.playerFacingZ, this.playerFacingX);
        const arms = w.id === 'reaping_cross' ? 4 : count;
        for (let i = 0; i < arms; i++) {
          const a = facing + (i / arms) * Math.PI * 2;
          const dx = Math.cos(a);
          const dz = Math.sin(a);
          for (let k = 2; k < range; k += 2) this.spawnSlashRing(this.playerX + dx * k, this.playerZ + dz * k, WEAPONS[w.id].accentHex, 0.2, 1.1, 1, 0.18);
          for (const o of [...this.enemies]) {
            const rx = o.x - this.playerX;
            const rz = o.z - this.playerZ;
            const along = rx * dx + rz * dz;
            if (along > 0 && along < range && Math.abs(rx * dz - rz * dx) < 1.3 + o.radius) this.damageEnemy(o, dmg, w.id, 4, this.playerX, this.playerZ);
          }
        }
        break;
      }
      case 'blood_leech':
      case 'hex_burst': {
        const near = this.enemies.filter((o) => Math.hypot(o.x - this.playerX, o.z - this.playerZ) < range);
        if (!near.length) break;
        this.triggerAttackAnim(0.25);
        const color = WEAPONS[w.id].accentHex;
        if (w.id === 'blood_leech') {
          near.sort((a, b) => Math.hypot(a.x - this.playerX, a.z - this.playerZ) - Math.hypot(b.x - this.playerX, b.z - this.playerZ));
          for (const o of near.slice(0, 1 + count)) {
            this.spawnBurst(o.x, 1, o.z, color, 8, 5);
            this.damageEnemy(o, dmg, w.id, 0, this.playerX, this.playerZ);
          }
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1 + Math.floor(w.level / 2));
        } else {
          const t = near.reduce((a, b) => (b.hp > a.hp ? b : a));
          this.spawnSlashRing(t.x, t.z, color, 0.4, 4, 1.2, 0.35);
          for (const o of [...this.enemies]) {
            if (Math.hypot(o.x - t.x, o.z - t.z) < 4) this.damageEnemy(o, dmg, w.id, 5, t.x, t.z);
          }
        }
        break;
      }
      case 'fire_wand': {
        this.triggerAttackAnim(0.28);
        const isEvo = w.evolved === 'inferno_storm';
        const shots = isEvo ? count + 3 : count;
        sound.playFire();
        for (let i = 0; i < shots; i++) {
          const target = this.findNearestEnemy(this.playerX, this.playerZ, range);
          const baseAng = target
            ? Math.atan2(target.z - this.playerZ, target.x - this.playerX)
            : Math.atan2(this.playerFacingZ, this.playerFacingX);
          const spread = (i - (shots - 1) / 2) * 0.22;
          const a = baseAng + spread;
          const speed = isEvo ? 24 : 19;
          const mesh = new THREE.Mesh(
            this.projGeoSphere,
            new THREE.MeshBasicMaterial({ color: hdrColor(isEvo ? 0xff4500 : 0xff7b29, 1.65) })
          );
          if (isEvo) mesh.scale.setScalar(1.45);
          mesh.position.set(this.playerX, launchBaseY + 1.0, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 1.0,
            z: this.playerZ,
            vx: Math.cos(a) * speed,
            vy: 0,
            vz: Math.sin(a) * speed,
            damage: dmg,
            radius: isEvo ? 0.9 : 0.55,
            life: isEvo ? 2.4 : 1.9,
            maxLife: 2.4,
            pierce: isEvo ? 4 : 1,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'fire',
            homing: true,
            explosive: isEvo,
            evolved: w.evolved,
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'lightning_chain': {
        const isEvo = w.evolved === 'thunderstorm';
        const bolts = isEvo ? 2 : 1;
        const maxJumps = count + (isEvo ? 4 : 0) + this.stats.chainReaction;
        sound.playLightning();
        const usedAll = new Set<number>();
        for (let b = 0; b < bolts; b++) {
          let curr = this.findNearestEnemy(this.playerX, this.playerZ, range, usedAll);
          if (!curr) continue;
          const pts: THREE.Vector3[] = [new THREE.Vector3(this.playerX, launchBaseY + 1.4, this.playerZ)];
          const hitChain = new Set<number>();
          for (let j = 0; j < maxJumps && curr; j++) {
            pts.push(new THREE.Vector3(curr.x, getTerrainHeightAt(curr.x, curr.z, this.currentMapId) + 1.3, curr.z));
            hitChain.add(curr.id);
            usedAll.add(curr.id);
            this.damageEnemy(curr, dmg * (1 - j * 0.05), w.id, 1.5);
            curr = this.findNearestEnemy(curr.x, curr.z, 9.5, hitChain);
          }
          this.spawnLightningLine(pts, isEvo ? 0xe0f2fe : 0x60a5fa);
        }
        break;
      }

      case 'toxic_flask': {
        sound.playFlask();
        const isEvo = w.evolved === 'plague_vortex';
        for (let i = 0; i < count; i++) {
          const t = this.findNearestEnemy(this.playerX, this.playerZ, range);
          const ang = t
            ? Math.atan2(t.z - this.playerZ, t.x - this.playerX) + (Math.random() - 0.5) * 0.45
            : Math.random() * Math.PI * 2;
          const dist = t ? Math.min(range * 0.85, Math.hypot(t.x - this.playerX, t.z - this.playerZ)) : 8 + Math.random() * 5;
          const flight = 0.48;
          const mesh = new THREE.Mesh(
            this.projGeoSphere,
            new THREE.MeshBasicMaterial({ color: isEvo ? 0x86efac : 0x4ade80 })
          );
          mesh.scale.setScalar(0.8);
          mesh.position.set(this.playerX, launchBaseY + 1.4, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 1.4,
            z: this.playerZ,
            vx: (Math.cos(ang) * dist) / flight,
            vy: 8.5,
            vz: (Math.sin(ang) * dist) / flight,
            damage: dmg,
            radius: 0.45,
            life: flight,
            maxLife: flight,
            pierce: 1,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'flask',
            area: area * (isEvo ? 1.4 : 1),
            evolved: w.evolved,
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'boomerang_blades': {
        sound.playSlash();
        const target = this.findNearestEnemy(this.playerX, this.playerZ, range);
        const baseAng = target
          ? Math.atan2(target.z - this.playerZ, target.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) / 2) * 0.38;
          const mesh = new THREE.Mesh(
            this.projGeoBoomerang,
            new THREE.MeshStandardMaterial({
              color: 0xf1f5f9,
              emissive: 0x38bdf8,
              emissiveIntensity: 0.35,
              metalness: 0.85,
              roughness: 0.2,
            })
          );
          mesh.scale.setScalar(w.areaMult);
          mesh.position.set(this.playerX, launchBaseY + 1.0, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 1.0,
            z: this.playerZ,
            vx: Math.cos(a) * 20,
            vy: 0,
            vz: Math.sin(a) * 20,
            damage: dmg,
            radius: 0.9 * w.areaMult,
            life: 2.0,
            maxLife: 2.0,
            pierce: 99,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'boomerang',
            returning: false,
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'meteor_core': {
        for (let i = 0; i < count; i++) {
          const e = this.enemies.length > 0 ? this.enemies[Math.floor(Math.random() * this.enemies.length)] : null;
          const tx = e ? e.x + (Math.random() - 0.5) * 3 : this.playerX + (Math.random() - 0.5) * 14;
          const tz = e ? e.z + (Math.random() - 0.5) * 3 : this.playerZ + (Math.random() - 0.5) * 14;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(area * 0.85, area, 24),
            new THREE.MeshBasicMaterial({
              color: 0xfb7185,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          const gy = getTerrainHeightAt(tx, tz, this.currentMapId);
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.set(tx, gy + 0.12, tz);
          this.vfxGroup.add(ring);

          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.05, 0),
            new THREE.MeshBasicMaterial({ color: hdrColor(0xff6b2c, 1.6) })
          );
          rock.position.set(tx, gy + 22, tz);
          this.vfxGroup.add(rock);

          this.zones.push({
            mesh: ring,
            extraMesh: rock,
            x: tx,
            z: tz,
            radius: area,
            life: 0.95,
            maxLife: 0.95,
            tickTimer: 0,
            damage: dmg,
            kind: 'meteor',
            weaponId: w.id,
          });
        }
        break;
      }

      case 'shadow_daggers': {
        const target = this.findNearestEnemy(this.playerX, this.playerZ, range);
        const baseAng = target
          ? Math.atan2(target.z - this.playerZ, target.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        sound.playSlash();
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) / 2) * 0.14;
          const mesh = new THREE.Mesh(
            this.projGeoDagger,
            new THREE.MeshBasicMaterial({ color: 0xcbd5e1 })
          );
          mesh.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
          mesh.position.set(this.playerX, launchBaseY + 1.0, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 1.0,
            z: this.playerZ,
            vx: Math.cos(a) * 28,
            vy: 0,
            vz: Math.sin(a) * 28,
            damage: dmg,
            radius: 0.45,
            life: 0.85,
            maxLife: 0.85,
            pierce: 2,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'dagger',
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'frost_nova': {
        this.triggerAttackAnim(0.38);
        sound.playFrost();
        this.spawnSlashRing(this.playerX, this.playerZ, 0x67e8f9, 0.8, area, 1.15, 0.42);
        this.spawnBurst(this.playerX, launchBaseY + 0.8, this.playerZ, 0xa5f3fc, 16, 9);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= area + e.radius) {
            e.freezeTimer = Math.max(e.freezeTimer, e.bossId ? 1.1 : 2.6);
            this.damageEnemy(e, dmg, w.id, 4);
          }
        }
        break;
      }

      case 'spirit_turret': {
        this.triggerAttackAnim(0.28);
        const maxTurrets = Math.min(4, count);
        while (this.turrets.filter((t) => t.kind !== 'tesla').length >= maxTurrets) {
          const idx = this.turrets.findIndex((t) => t.kind !== 'tesla');
          if (idx < 0) break;
          const [old] = this.turrets.splice(idx, 1);
          this.vfxGroup.remove(old.group);
        }
        const a = Math.random() * Math.PI * 2;
        const tx = this.playerX + Math.cos(a) * 2.8;
        const tz = this.playerZ + Math.sin(a) * 2.8;
        const ty = getTerrainHeightAt(tx, tz, this.currentMapId);
        const group = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.65, 0.9, 6),
          new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, flatShading: true })
        );
        base.position.y = 0.45;
        group.add(base);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.48, 0),
          new THREE.MeshStandardMaterial({
            color: 0x2dd4bf,
            emissive: 0x2dd4bf,
            emissiveIntensity: 1.55,
            roughness: 0.1,
            flatShading: true,
          })
        );
        crystal.position.y = 1.35;
        group.add(crystal);
        group.position.set(tx, ty, tz);
        this.vfxGroup.add(group);
        this.turrets.push({
          group,
          crystal,
          x: tx,
          z: tz,
          life: 14,
          fireTimer: 0.35,
          damage: dmg,
          range,
        });
        break;
      }

      case 'gravity_well': {
        for (let i = 0; i < count; i++) {
          const t = this.findNearestEnemy(this.playerX, this.playerZ, range);
          const tx = t ? t.x : this.playerX + this.playerFacingX * 8;
          const tz = t ? t.z : this.playerZ + this.playerFacingZ * 8;
          const mesh = new THREE.Mesh(
            new THREE.RingGeometry(0.6, area, 28),
            new THREE.MeshBasicMaterial({
              color: 0xa78bfa,
              transparent: true,
              opacity: 0.45,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          mesh.rotation.x = -Math.PI * 0.5;
          mesh.position.set(tx, getTerrainHeightAt(tx, tz, this.currentMapId) + 0.14, tz);
          this.vfxGroup.add(mesh);
          this.zones.push({
            mesh,
            x: tx,
            z: tz,
            radius: area,
            life: 2.6,
            maxLife: 2.6,
            tickTimer: 0.35,
            damage: dmg,
            kind: 'gravity',
            weaponId: w.id,
          });
        }
        break;
      }

      case 'wind_blades': {
        const evolved = w.evolved === 'tempest_gale';
        const shots = count + (evolved ? 2 : 0);
        const baseTarget = this.findNearestEnemy(this.playerX, this.playerZ, range * 1.4);
        const baseAngle = baseTarget
          ? Math.atan2(baseTarget.z - this.playerZ, baseTarget.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        sound.playWind();
        for (let i = 0; i < shots; i++) {
          const spread = (i - (shots - 1) * 0.5) * (evolved ? 0.28 : 0.24);
          const a = baseAngle + spread;
          const speed = evolved ? 24 : 20;
          const mesh = new THREE.Mesh(
            new THREE.RingGeometry(0.45, evolved ? 1.35 : 0.98, 14, 1, -Math.PI * 0.45, Math.PI * 0.9),
            new THREE.MeshBasicMaterial({
              color: evolved ? 0x6ee7b7 : 0x5eead4,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          mesh.rotation.x = -Math.PI * 0.5;
          mesh.rotation.z = -a;
          mesh.position.set(this.playerX, launchBaseY + 0.95, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 0.95,
            z: this.playerZ,
            vx: Math.cos(a) * speed,
            vy: 0,
            vz: Math.sin(a) * speed,
            damage: dmg * (evolved ? 1.35 : 1),
            radius: evolved ? 1.45 * area : 1.05 * area,
            life: evolved ? 1.55 : 1.15,
            maxLife: evolved ? 1.55 : 1.15,
            pierce: evolved ? 10 : 5,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'wind',
            hitIds: new Set(),
            evolved: w.evolved,
          });
        }
        break;
      }

      case 'arcane_laser': {
        const evolved = w.evolved === 'prism_beam';
        const beamCount = evolved ? Math.max(3, count + 1) : count;
        const beamLen = range * (evolved ? 1.35 : 1.0);
        const beamWidth = evolved ? 1.25 * area : 0.72 * area;
        const t = this.findNearestEnemy(this.playerX, this.playerZ, beamLen);
        const baseAngle = t
          ? Math.atan2(t.z - this.playerZ, t.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        sound.playLaser();
        for (let b = 0; b < beamCount; b++) {
          const offset = beamCount === 1 ? 0 : (b - (beamCount - 1) * 0.5) * 0.34;
          const a = baseAngle + offset;
          const dx = Math.cos(a);
          const dz = Math.sin(a);
          const beamColor = evolved
            ? b % 3 === 0
              ? 0xf472b6
              : b % 3 === 1
              ? 0x38bdf8
              : 0xfde047
            : 0xc084fc;
          const geo = new THREE.BoxGeometry(beamLen, 0.28, beamWidth * 0.75);
          const mat = new THREE.MeshBasicMaterial({
            color: beamColor,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(this.playerX + dx * beamLen * 0.5, launchBaseY + 1.05, this.playerZ + dz * beamLen * 0.5);
          mesh.rotation.y = -a;
          this.vfxGroup.add(mesh);
          this.beams.push({ mesh, life: evolved ? 0.3 : 0.22, maxLife: evolved ? 0.3 : 0.22 });

          // Damage every enemy intersecting the beam segment
          const targets = this.enemies.filter((e) => {
            if (e.hp <= 0) return false;
            const ex = e.x - this.playerX;
            const ez = e.z - this.playerZ;
            const along = ex * dx + ez * dz;
            if (along < 0 || along > beamLen + e.radius) return false;
            const perp = Math.abs(-ex * dz + ez * dx);
            return perp <= beamWidth * 0.65 + e.radius;
          });
          for (let i = 0; i < targets.length; i++) {
            this.damageEnemy(targets[i], dmg * (evolved ? 1.45 : 1), w.id, 1.5, this.playerX, this.playerZ);
          }
        }
        break;
      }

      case 'sun_lance': {
        this.triggerAttackAnim(0.28);
        const t = this.findNearestEnemy(this.playerX, this.playerZ, range);
        const baseAng = t
          ? Math.atan2(t.z - this.playerZ, t.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        sound.playSlash();
        const boltScale = Math.min(1.4, area);
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) * 0.5) * 0.16;
          const bolt = new THREE.Group();
          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.11, 2.1 * boltScale, 6),
            new THREE.MeshBasicMaterial({ color: hdrColor(0xfacc15, 1.5) })
          );
          shaft.rotation.x = Math.PI * 0.5;
          bolt.add(shaft);
          const head = new THREE.Mesh(
            new THREE.ConeGeometry(0.22 * boltScale, 0.65 * boltScale, 6),
            new THREE.MeshBasicMaterial({ color: hdrColor(0xfef08a, 1.8) })
          );
          head.rotation.x = Math.PI * 0.5;
          head.position.z = 1.2 * boltScale;
          bolt.add(head);
          bolt.rotation.y = Math.PI * 0.5 - a;
          bolt.position.set(this.playerX, launchBaseY + 1.05, this.playerZ);
          this.vfxGroup.add(bolt);
          this.projectiles.push({
            mesh: bolt as unknown as THREE.Mesh,
            x: this.playerX,
            y: launchBaseY + 1.05,
            z: this.playerZ,
            vx: Math.cos(a) * 32,
            vy: 0,
            vz: Math.sin(a) * 32,
            damage: dmg,
            radius: 0.72 * area,
            life: 0.85,
            maxLife: 0.85,
            pierce: 9,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'sun_lance',
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'seismic_ring': {
        this.triggerAttackAnim(0.35);
        sound.playHammer();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        this.spawnSlashRing(this.playerX, this.playerZ, 0xd97706, 0.8, area, 1.18, 0.42);
        this.spawnSlashRing(this.playerX, this.playerZ, 0xfbbf24, 0.5, area * 0.65, 1.25, 0.3);
        this.spawnBurst(this.playerX, 0.35, this.playerZ, 0xd97706, 16, 10);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= area + e.radius) {
            this.damageEnemy(e, dmg, w.id, 10.5);
          }
        }
        break;
      }

      case 'starfall_rain': {
        sound.playLightning();
        for (let i = 0; i < count; i++) {
          const e =
            this.enemies.length > 0
              ? this.enemies[Math.floor(Math.random() * this.enemies.length)]
              : null;
          const tx = e ? e.x + (Math.random() - 0.5) * 2.5 : this.playerX + (Math.random() - 0.5) * 14;
          const tz = e ? e.z + (Math.random() - 0.5) * 2.5 : this.playerZ + (Math.random() - 0.5) * 14;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(area * 0.82, area, 22),
            new THREE.MeshBasicMaterial({
              color: 0x818cf8,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          const gy = getTerrainHeightAt(tx, tz, this.currentMapId);
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.set(tx, gy + 0.12, tz);
          this.vfxGroup.add(ring);
          const star = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.85, 0),
            new THREE.MeshBasicMaterial({ color: 0xc4b5fd })
          );
          star.position.set(tx, gy + 20, tz);
          this.vfxGroup.add(star);
          this.zones.push({
            mesh: ring,
            extraMesh: star,
            x: tx,
            z: tz,
            radius: area,
            life: 0.65,
            maxLife: 0.65,
            tickTimer: 0,
            damage: dmg,
            kind: 'meteor',
            weaponId: w.id,
          });
        }
        break;
      }

      case 'tesla_coil': {
        const maxPylons = Math.min(3, count);
        const teslaCount = this.turrets.filter((t) => t.kind === 'tesla').length;
        if (teslaCount >= maxPylons) {
          const idx = this.turrets.findIndex((t) => t.kind === 'tesla');
          if (idx >= 0) {
            const [old] = this.turrets.splice(idx, 1);
            this.vfxGroup.remove(old.group);
          }
        }
        const a = Math.random() * Math.PI * 2;
        const tx = this.playerX + Math.cos(a) * 3.2;
        const tz = this.playerZ + Math.sin(a) * 3.2;
        const group = new THREE.Group();
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.58, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6, flatShading: true })
        );
        pillar.position.y = 0.68;
        group.add(pillar);
        const crystal = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.11, 6, 12),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 1.75,
            roughness: 0.1,
            flatShading: true,
          })
        );
        crystal.position.y = 1.55;
        group.add(crystal);
        group.position.set(tx, getTerrainHeightAt(tx, tz, this.currentMapId), tz);
        this.vfxGroup.add(group);
        this.turrets.push({
          group,
          crystal,
          x: tx,
          z: tz,
          life: 13,
          fireTimer: 0.45,
          damage: dmg,
          range,
          kind: 'tesla',
          area,
        });
        break;
      }

      case 'ice_spear': {
        this.triggerAttackAnim(0.28);
        const t = this.findNearestEnemy(this.playerX, this.playerZ, range);
        const baseAng = t
          ? Math.atan2(t.z - this.playerZ, t.x - this.playerX)
          : Math.atan2(this.playerFacingZ, this.playerFacingX);
        sound.playFrost();
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) * 0.5) * 0.18;
          const mesh = new THREE.Mesh(
            new THREE.ConeGeometry(0.24 * Math.min(1.4, area), 2.35, 5),
            new THREE.MeshBasicMaterial({ color: hdrColor(0x67e8f9, 1.55) })
          );
          mesh.rotation.order = 'YXZ';
          mesh.rotation.x = Math.PI * 0.5;
          mesh.rotation.y = Math.PI * 0.5 - a;
          mesh.position.set(this.playerX, launchBaseY + 1.0, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 1.0,
            z: this.playerZ,
            vx: Math.cos(a) * 28,
            vy: 0,
            vz: Math.sin(a) * 28,
            damage: dmg,
            radius: 0.65 * area,
            life: 0.9,
            maxLife: 0.9,
            pierce: 6,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'ice_spear',
            hitIds: new Set(),
          });
        }
        break;
      }

      case 'ember_nova': {
        this.triggerAttackAnim(0.28);
        sound.playFire();
        const spin = this.runTime * 1.9;
        for (let i = 0; i < count; i++) {
          const a = spin + (i / count) * Math.PI * 2;
          const mesh = new THREE.Mesh(
            this.projGeoSphere,
            new THREE.MeshBasicMaterial({ color: hdrColor(i % 2 === 0 ? 0xfb923c : 0xfacc15, 1.6) })
          );
          mesh.scale.setScalar(0.72 * Math.min(1.4, area));
          mesh.position.set(this.playerX, launchBaseY + 0.95, this.playerZ);
          this.vfxGroup.add(mesh);
          this.projectiles.push({
            mesh,
            x: this.playerX,
            y: launchBaseY + 0.95,
            z: this.playerZ,
            vx: Math.cos(a) * 16.5,
            vy: 0,
            vz: Math.sin(a) * 16.5,
            damage: dmg,
            radius: 0.58 * area,
            life: 0.92,
            maxLife: 0.92,
            pierce: 2,
            fromEnemy: false,
            weaponId: w.id,
            kind: 'ember',
            explosive: false,
            hitIds: new Set(),
          });
        }
        this.spawnSlashRing(this.playerX, this.playerZ, 0xfb923c, 0.4, 3.2 * Math.min(1.5, area), 1.15, 0.28);
        break;
      }
    }
  }

  private spawnZone(
    x: number,
    z: number,
    radius: number,
    life: number,
    damage: number,
    kind: ZoneEntity['kind'],
    weaponId?: WeaponId
  ): void {
    const color = kind === 'plague_vortex' ? 0x86efac : kind === 'poison' ? 0x4ade80 : 0xf43f5e;
    const mesh = new THREE.Mesh(
      kind === 'boss_slam' ? new THREE.RingGeometry(radius * 0.78, radius, 28) : new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: kind === 'boss_slam' ? 0.72 : 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(x, getTerrainHeightAt(x, z, this.currentMapId) + 0.14, z);
    this.vfxGroup.add(mesh);
    this.zones.push({
      mesh,
      x,
      z,
      radius,
      life,
      maxLife: life,
      tickTimer: 0.15,
      damage,
      kind,
      weaponId,
    });
  }

  // --- Finish Run & Save ---
  private finishRun(victory: boolean): void {
    this.phase = victory ? 'victory' : 'gameover';
    cgGameplayStop();
    sound.setIntensity('menu');
    if (victory) sound.playVictory();
    else sound.playDefeat();

    const prevBestTime = this.save.stats.bestTime;
    const prevBestLevel = this.save.stats.bestLevel;
    const isNewBestTime = this.runTime > prevBestTime;
    const isNewBestLevel = this.level > prevBestLevel;

    this.save.stats.totalPlaytime += this.runTime;
    this.save.stats.totalRuns += 1;
    if (isNewBestTime) this.save.stats.bestTime = this.runTime;
    if (isNewBestLevel) this.save.stats.bestLevel = this.level;
    if (victory && this.currentMode === 'classic') {
      this.save.stats.wonClassic += 1;
    }

    // Favorite weapon update
    let fav = this.save.stats.favoriteWeapon;
    let bestKills = -1;
    for (const [k, v] of Object.entries(this.save.stats.weaponKills)) {
      if (v > bestKills) {
        bestKills = v;
        fav = k;
      }
    }
    this.save.stats.favoriteWeapon = fav;

    const diff = DIFFICULTY_MULT[this.save.selectedDifficulty];
    const mutCoinMult = 1 + getMutatorCoinBonus(Array.from(this.activeMutators));
    const timeCoins = Math.floor(this.runTime * 0.32 * diff.coins);
    const killCoins = Math.floor(this.kills * 0.28 * diff.coins);
    const spentCredit = Math.round(this.coinsSpent * 0.5);
    const totalRunCoins = Math.round((this.coinsEarned + spentCredit + timeCoins + killCoins) * this.stats.goldMult * mutCoinMult);

    let bonusCoins = 0;
    if (victory) bonusCoins += Math.round(120 * diff.coins);
    if (this.currentMode === 'daily') {
      const today = getDailyChallengeInfo().dateKey;
      if (this.save.dailyCompletedDate !== today && (victory || this.runTime >= 180)) {
        this.save.dailyCompletedDate = today;
        bonusCoins += 150;
      }
    }

    // Achievements check
    const newAch: string[] = [];
    for (const a of ACHIEVEMENTS) {
      if (this.save.achievements.includes(a.id)) continue;
      const val = this.save.stats[a.statKey];
      if (val >= a.target) {
        this.save.achievements.push(a.id);
        this.shardsEarned += a.rewardShards;
        newAch.push(`${a.name} (+${a.rewardShards} Shards)`);
      }
    }

    // Quest-locked Game Modes unlock check
    const allModes: GameModeId[] = ['classic', 'endless', 'boss_rush', 'challenge', 'daily'];
    const prevModes = new Set(this.save.unlockedModes);
    const updatedModes = allModes.filter(
      (modeId) => getModeUnlockStatus(modeId, this.save.stats).unlocked
    );
    for (const modeId of updatedModes) {
      if (!prevModes.has(modeId)) {
        newAch.push(`Mode Unlocked: ${MODE_INFO[modeId].name}`);
      }
    }
    this.save.unlockedModes = updatedModes;

    // Gold is run-only. Soul Shards are the sole persistent currency.
    this.shardsEarned += Math.floor(this.runTime / 240);
    if (victory) this.shardsEarned += 3;
    this.save.shards += this.shardsEarned;
    this.pendingNewAchievements = newAch;

    const topWeapons = [...this.activeWeapons]
      .sort((a, b) => b.totalDamage - a.totalDamage)
      .slice(0, 4)
      .map((w) => ({ name: w.evolved ? EVOLUTIONS[w.evolved].name : WEAPONS[w.id].name, damage: Math.round(w.totalDamage) }));

    this.runSummary = {
      victory,
      mode: this.currentMode,
      mapId: this.currentMapId,
      characterId: this.currentCharId,
      time: this.runTime,
      kills: this.kills,
      level: this.level,
      bossesDefeated: this.bossesDefeated,
      coinsEarned: totalRunCoins,
      bonusCoins,
      shardsEarned: this.shardsEarned,
      highestHit: this.highestHit,
      isNewBestTime,
      isNewBestLevel,
      newAchievements: newAch,
      evolvedWeapons: this.evolvedThisRun,
      topWeapons,
      chestsOpened: this.chestsOpened,
      totalXpCollected: Math.round(this.totalXpCollected),
      rewardedDoubleAvailable: !this.currentRunRewardedClaimed && totalRunCoins > 0,
    };

    this.onSaveChange({ ...this.save });
    this.emitHud();
  }

  // --- Main Simulation Tick ---
  private loop = (timestamp: number) => {
    if (this.disposed) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.contextLost) {
      if (this.phase === 'menu') {
        this.updateMenuScene(dt);
      } else if (this.phase === 'playing') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.updateGame(dt);
        }
      }
      if (this.useBloom && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.066 || this.phase === 'levelup' || this.phase === 'shrine') {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private scheduleAfterDraw(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(() => this.loop(performance.now()), 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(() => this.loop(performance.now()), 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMenuScene(dt: number): void {
    const isHero = this.previewMode === 'hero';
    const isBiome = this.previewMode === 'biome';
    this.menuOrbitAngle += dt * (isHero ? 0.55 : isBiome ? 0.16 : 0.15);

    const heroGroundY = getTerrainHeightAt(0, 0, this.currentMapId);
    this.playerRig.group.position.set(0, heroGroundY, 0);
    this.playerShadow.position.set(0, heroGroundY + 0.04, 0);
    this.dashRing.position.set(0, heroGroundY + 0.06, 0);
    this.updateSnappedSunLight(0, heroGroundY, 0);
    this.updateEnemyShadows();

    const targetR = isHero ? 9.6 : isBiome ? 34.0 : 14.5;
    const targetY = isHero ? heroGroundY + 3.05 : isBiome ? 17.0 : heroGroundY + 7.2;
    const lookY = isHero ? heroGroundY + 1.45 : isBiome ? 1.8 : heroGroundY + 1.8;

    if (isHero) {
      // Gently sway in front of the hero so face, sculpted armor & weapon always face the viewer
      const sway = Math.sin(this.menuOrbitAngle * 0.85) * 0.34;
      const offsetX = -0.95;
      const desiredX = Math.sin(sway) * targetR + Math.cos(sway) * offsetX;
      const desiredZ = Math.cos(sway) * targetR - Math.sin(sway) * offsetX;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 6, dt);
      this.camera.lookAt(offsetX * 0.82, lookY, 0);
      this.heroKeyLight.position.set(2.4, heroGroundY + 3.8, 4.4);
      this.heroKeyLight.intensity = 9.0;
      this.heroRimLight.position.set(-2.4, heroGroundY + 3.0, -2.8);
      this.heroRimLight.intensity = 4.5;
    } else {
      const desiredX = Math.sin(this.menuOrbitAngle) * targetR;
      const desiredZ = Math.cos(this.menuOrbitAngle) * targetR;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 6, dt);
      this.camera.lookAt(0, lookY, 0);
      this.heroKeyLight.position.set(Math.sin(this.menuOrbitAngle + 0.5) * 4.2, heroGroundY + 4.0, Math.cos(this.menuOrbitAngle + 0.5) * 4.2);
      this.heroKeyLight.intensity = 7.5;
      this.heroRimLight.position.set(-Math.sin(this.menuOrbitAngle) * 3.4, heroGroundY + 3.2, -Math.cos(this.menuOrbitAngle) * 3.4);
      this.heroRimLight.intensity = 4.0;
    }

    // Random hero preview actions & default weapon attack animations
    if (isHero) {
      this.previewActionTimer -= dt;
      this.previewActionElapsed += dt;
      if (this.previewActionTimer <= 0) {
        const actions: Array<'swing' | 'spin' | 'leap' | 'cast'> = ['swing', 'spin', 'leap', 'cast'];
        this.previewAction = actions[Math.floor(Math.random() * actions.length)];
        this.previewActionElapsed = 0;
        this.previewActionDur = this.previewAction === 'spin' ? 0.75 : 0.65;
        this.previewActionTimer = 1.45 + Math.random() * 1.1;
        this.previewAttackFired = false;
      }

      const p = Math.min(1, this.previewActionElapsed / Math.max(0.01, this.previewActionDur));
      const ch = CHARACTERS[this.currentCharId] || CHARACTERS.wanderer;
      const wpColor = WEAPONS[ch.startingWeapon].accentHex;

      if (this.previewAction === 'swing' && p < 1) {
        this.playerRig.weaponPivot.rotation.y = Math.sin(p * Math.PI) * 1.9;
        this.playerRig.weaponPivot.rotation.x = Math.sin(p * Math.PI) * -0.65;
        this.playerRig.body.rotation.y = Math.sin(p * Math.PI) * 0.45;
        this.playerRig.body.position.y = Math.sin(p * Math.PI) * 0.14;
        if (!this.previewAttackFired && p > 0.35) {
          this.previewAttackFired = true;
          this.spawnSlashRing(0, 0, wpColor, 1.0, 3.6, 0.9, 0.34);
          this.spawnBurst(0, heroGroundY + 1.1, 1.2, wpColor, 12, 6.5);
        }
      } else if (this.previewAction === 'spin' && p < 1) {
        this.playerRig.group.rotation.y = 0.22 + p * Math.PI * 2;
        this.playerRig.weaponPivot.rotation.x = 0.25;
        this.playerRig.body.position.y = Math.sin(p * Math.PI) * 0.28;
        if (!this.previewAttackFired && p > 0.25) {
          this.previewAttackFired = true;
          this.spawnSlashRing(0, 0, wpColor, 0.8, 4.1, 1.0, 0.42);
          this.spawnBurst(0, heroGroundY + 1.0, 0, wpColor, 14, 7.2);
        }
      } else if (this.previewAction === 'leap' && p < 1) {
        this.playerRig.body.position.y = Math.sin(p * Math.PI) * 1.15;
        this.playerRig.leftLeg.rotation.x = Math.sin(p * Math.PI) * -0.6;
        this.playerRig.rightLeg.rotation.x = Math.sin(p * Math.PI) * 0.55;
        this.playerRig.weaponPivot.rotation.x = Math.sin(p * Math.PI) * -0.9;
        if (!this.previewAttackFired && p > 0.78) {
          this.previewAttackFired = true;
          this.spawnSlashRing(0, 0, wpColor, 0.6, 4.4, 1.0, 0.4);
          this.spawnBurst(0, heroGroundY + 0.4, 0, wpColor, 16, 8.0);
        }
      } else if (this.previewAction === 'cast' && p < 1) {
        this.playerRig.body.position.y = 0.2 + Math.sin(p * Math.PI) * 0.35;
        this.playerRig.weaponPivot.rotation.x = -0.85 * Math.sin(p * Math.PI);
        this.playerRig.body.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.08);
        if (!this.previewAttackFired && p > 0.4) {
          this.previewAttackFired = true;
          this.spawnBurst(0, heroGroundY + 1.5, 0.4, wpColor, 18, 6.2);
          this.spawnSlashRing(0, 0, wpColor, 0.5, 3.2, 1.3, 0.42);
        }
      } else {
        this.playerRig.body.position.y = Math.sin(this.menuOrbitAngle * 2.5) * 0.05;
        this.playerRig.body.rotation.y = THREE.MathUtils.damp(this.playerRig.body.rotation.y, 0, 8, dt);
        this.playerRig.body.scale.setScalar(THREE.MathUtils.damp(this.playerRig.body.scale.x, 1, 8, dt));
        this.playerRig.weaponPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.weaponPivot.rotation.x, 0, 8, dt);
        this.playerRig.weaponPivot.rotation.y = THREE.MathUtils.damp(this.playerRig.weaponPivot.rotation.y, 0, 8, dt);
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 8, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 8, dt);
        this.playerRig.group.rotation.y = THREE.MathUtils.damp(this.playerRig.group.rotation.y, 0.22, 4, dt);
      }
    } else {
      this.playerRig.body.position.y = Math.sin(this.menuOrbitAngle * 6) * 0.07;
      this.playerRig.body.rotation.y = 0;
      this.playerRig.body.scale.setScalar(1);
      this.playerRig.weaponPivot.rotation.set(0, 0, 0);
      this.playerRig.leftLeg.rotation.x = 0;
      this.playerRig.rightLeg.rotation.x = 0;
      this.playerRig.group.rotation.y = 0;
    }

    if (this.collectRing) this.collectRing.visible = false;
    if (this.playerRig.wings) {
      this.playerRig.wings.children.forEach((w, idx) => {
        w.rotation.y = (idx === 0 ? -1 : 1) * (0.08 + Math.sin(this.menuOrbitAngle * 10) * 0.12);
      });
    }
    this.playerRig.cloak.rotation.x = 0.25 + Math.sin(this.menuOrbitAngle * 7) * 0.09;
    this.updateVfx(dt);
    if (this.ambientParticles) {
      this.ambientParticles.rotation.y += dt * 0.025;
    }
    this.animateEnvironment(this.menuOrbitAngle * 4);
  }

  private animateEnvironment(t: number): void {
    for (let i = 0; i < this.floatingProps.length; i++) {
      const fp = this.floatingProps[i];
      fp.obj.position.y = fp.baseY + Math.sin(t * fp.speed + fp.phase) * 0.42;
      fp.obj.rotation.y = t * 0.65 + fp.phase;
    }
    if (this.grassInst && this.grassBases.length > 0) {
      for (let i = 0; i < this.grassBases.length; i++) {
        const gb = this.grassBases[i];
        _dummy.position.set(gb.x, getTerrainHeightAt(gb.x, gb.z, this.currentMapId) - 0.04, gb.z);
        _dummy.rotation.set(Math.sin(t * 1.4 + gb.phase) * 0.14, gb.ry, Math.cos(t * 1.1 + gb.phase) * 0.1);
        _dummy.scale.set(gb.s, gb.s, gb.s);
        _dummy.updateMatrix();
        this.grassInst.setMatrixAt(i, _dummy.matrix);
      }
      this.grassInst.instanceMatrix.needsUpdate = true;
    }
  }

  private updateGame(dt: number): void {
    this.runTime += dt;
    this.stageTime += dt;

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.flash) {
      this.flash.timer -= dt;
      if (this.flash.timer <= 0) this.flash = null;
    }
    if (this.killStreakTimer > 0) {
      this.killStreakTimer -= dt;
      if (this.killStreakTimer <= 0) this.killStreak = 0;
    }
    if (this.xpComboTimer > 0) {
      this.xpComboTimer -= dt;
      if (this.xpComboTimer <= 0) this.xpCombo = 0;
    }
    if (this.activeBuff) {
      this.activeBuff.remaining -= dt;
      if (this.activeBuff.remaining <= 0) this.activeBuff = null;
    }

    // Dynamic music intensity shifts
    const hasBoss = this.enemies.some((e) => Boolean(e.bossId));
    const hasElite = !hasBoss && this.enemies.some((e) => e.type === 'elite' || e.type === 'miniboss');
    sound.setIntensity(hasBoss ? 'boss' : hasElite ? 'elite' : this.enemies.length >= 28 ? 'intense' : 'calm');

    // Regen & shield
    if (this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.hpRegen * dt);
    }
    if (this.stats.maxShield > 0 && this.stats.shield < this.stats.maxShield) {
      this.stats.shieldRegenTimer -= dt;
      if (this.stats.shieldRegenTimer <= 0) {
        this.stats.shield = Math.min(this.stats.maxShield, this.stats.shield + this.stats.maxShield * 0.28 * dt);
      }
    }

    // Mobile uses a direct 360-degree virtual stick. Keyboard keeps the original
    // tank-style W/S movement and A/D turning for desktop.
    let turnInput = 0;
    let moveInput = 0;
    let worldDirX = 0;
    let worldDirZ = 0;
    const touchMagnitude = Math.hypot(this.touchMoveX, this.touchMoveZ);
    const turnSpeed = 2.8;
    if (touchMagnitude > 0.045) {
      moveInput = Math.min(1, touchMagnitude);
      const desiredX = this.touchMoveX / touchMagnitude;
      const desiredZ = -this.touchMoveZ / touchMagnitude;
      const desiredYaw = Math.atan2(desiredX, desiredZ);
      const yawDelta = Math.atan2(
        Math.sin(desiredYaw - this.playerRotY),
        Math.cos(desiredYaw - this.playerRotY)
      );
      this.playerRotY += THREE.MathUtils.clamp(yawDelta, -turnSpeed * dt, turnSpeed * dt);
      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);
      this.playerFacingX = fwdX;
      this.playerFacingZ = fwdZ;
      worldDirX = fwdX * moveInput;
      worldDirZ = fwdZ * moveInput;
    } else {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveInput -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turnInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turnInput += 1;
      turnInput = THREE.MathUtils.clamp(turnInput, -1, 1);
      moveInput = THREE.MathUtils.clamp(moveInput, -1, 1);
      if (Math.abs(turnInput) > 0.01) this.playerRotY -= turnInput * turnSpeed * dt;
      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);
      this.playerFacingX = fwdX;
      this.playerFacingZ = fwdZ;
      worldDirX = fwdX * moveInput;
      worldDirZ = fwdZ * moveInput;
    }
    const hasMove = Math.abs(moveInput) > 0.05;

    const mapSlow = MAPS[this.currentMapId].slowFactor ?? 1;
    const galeSpd = this.activeArtifactBuffs.has('zephyr_boots') ? 1.38 : 1;
    const slipSpd = this.slipstreamTimer > 0 ? 1.28 : 1;
    const baseRunSpeed = this.stats.moveSpeed * mapSlow * slipSpd * galeSpd;
    // Downhill slide: the steeper the drop ahead, the faster you go
    const here = getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId);
    const ahead = getTerrainHeightAt(this.playerX + worldDirX, this.playerZ + worldDirZ, this.currentMapId);
    const slope = hasMove ? here - ahead : 0;
    const slide = 1 + THREE.MathUtils.clamp(slope * 1.6, -0.12, 0.6);
    const targetVx = worldDirX * baseRunSpeed * slide;
    const targetVz = worldDirZ * baseRunSpeed * slide;
    const curHorizSpeed = Math.hypot(this.playerVx, this.playerVz);

    if (this.isGrounded) {
      // Extra speed bleeds off slowly, so slides and well-timed hops carry momentum
      const carrying = hasMove && curHorizSpeed > baseRunSpeed * 1.05;
      const accel = carrying ? 2.5 : hasMove ? 17 : 15;
      this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, accel, dt);
      this.playerVz = THREE.MathUtils.damp(this.playerVz, targetVz, accel, dt);
    } else {
      // Airborne momentum preservation while still steering slightly with W/S and turning
      if (hasMove) {
        const desiredSpeed = Math.max(baseRunSpeed, curHorizSpeed);
        const airBlend = curHorizSpeed > baseRunSpeed * 1.05 ? 3.2 : 9.5;
        this.playerVx = THREE.MathUtils.damp(this.playerVx, worldDirX * desiredSpeed, airBlend, dt);
        this.playerVz = THREE.MathUtils.damp(this.playerVz, worldDirZ * desiredSpeed, airBlend, dt);
        if (curHorizSpeed > baseRunSpeed * 1.05) {
          const drag = Math.exp(-0.28 * dt);
          this.playerVx *= drag;
          this.playerVz *= drag;
        }
      } else {
        const drag = Math.exp(-0.45 * dt);
        this.playerVx *= drag;
        this.playerVz *= drag;
      }
    }
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.playerRig.body.scale.x = THREE.MathUtils.damp(this.playerRig.body.scale.x, 1, 14, dt);
    this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, 1, 14, dt);
    this.playerRig.body.scale.z = THREE.MathUtils.damp(this.playerRig.body.scale.z, 1, 14, dt);

    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.slipstreamTimer > 0) this.slipstreamTimer = Math.max(0, this.slipstreamTimer - dt);
    for (const [id, rem] of this.activeArtifactBuffs.entries()) {
      const next = rem - dt;
      if (next <= 0) this.activeArtifactBuffs.delete(id);
      else this.activeArtifactBuffs.set(id, next);
    }

    if (this.dashCooldownTimer > 0) this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);

    const stepDist = Math.hypot(this.playerVx * dt, this.playerVz * dt);
    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    if (this.tutorialActive) {
      this.tutorialMoveDist += stepDist;
      if (this.tutorialStep === 1 && this.tutorialMoveDist >= 7) {
        this.advanceTutorial();
      }
    }

    // Obstacle push-out (spatial grid lookup)
    const nearObs = this.getNearbyObstacles(this.playerX, this.playerZ);
    if (nearObs) {
      for (let oi = 0; oi < nearObs.length; oi++) {
        const obs = nearObs[oi];
        const dx = this.playerX - obs.x;
        const dz = this.playerZ - obs.z;
        const d = Math.hypot(dx, dz);
        const minD = obs.r + 0.72;
        if (d < minD && d > 0.001) {
          this.playerX = obs.x + (dx / d) * minD;
          this.playerZ = obs.z + (dz / d) * minD;
        }
      }
    }

    // Clamp to irregular arena boundary
    const pr = Math.hypot(this.playerX, this.playerZ);
    const pMaxR = getArenaRadiusAtAngle(Math.atan2(this.playerZ, this.playerX), this.currentMapId) - 1.25;
    if (pr > pMaxR) {
      const s = pMaxR / pr;
      this.playerX *= s;
      this.playerZ *= s;
    }

    // Rock platforms are solid unless you jump high enough to get on top
    const ledge = platformAt(this.playerX, this.playerZ);
    if (ledge && getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId) - (this.prevGroundY + this.playerY) > 0.45) {
      this.playerX -= this.playerVx * dt;
      this.playerZ -= this.playerVz * dt;
    }

    const speedNow = Math.hypot(this.playerVx, this.playerVz);
    if (speedNow > 0.6) {
      this.walkPhase += dt * speedNow * 1.35;
    } else {
      this.walkPhase += dt * 1.8;
    }

    // Vertical 3D world-space jump physics over rolling hills, plateaus, and ramps
    const playerGroundY = getTerrainHeightAt(this.playerX, this.playerZ, this.currentMapId);
    if (this.isGrounded) {
      // Stepping briskly off a plateau/ramp lip detaches smoothly into a fall with coyote time
      const drop = this.prevGroundY - playerGroundY;
      if (drop > Math.max(0.42, stepDist * 1.15)) {
        this.isGrounded = false;
        this.playerY = drop;
        this.playerVy = Math.min(0, this.playerVy);
        this.coyoteTimer = 0.14;
      } else {
        this.playerY = 0;
        this.coyoteTimer = 0.14;
        this.prevGroundY = playerGroundY;
      }
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      this.tryExecuteJump();
    }
    if (!this.isGrounded) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      // Slightly softer gravity near the jump apex for crisp hangtime over terrain gaps
      const gravity = Math.abs(this.playerVy) < 3.6 ? 29.0 : 39.5;
      const prevWorldY = this.prevGroundY + this.playerY;
      this.playerVy -= gravity * dt;
      const nextWorldY = prevWorldY + this.playerVy * dt;
      this.playerY = nextWorldY - playerGroundY;
      if (this.playerY > this.peakAirHeight) this.peakAirHeight = this.playerY;
      if (this.playerY <= 0) {
        this.playerY = 0;
        const wasHeavySlam =
          this.peakAirHeight >= 2.2 || (this.currentCharId === 'berserker' && this.peakAirHeight >= 1.2);
        this.playerVy = 0;
        this.isGrounded = true;
        this.jumpsUsed = 0;
        this.coyoteTimer = 0.14;
        sound.playLand(wasHeavySlam);
        this.playerRig.body.scale.set(1.16, 0.84, 1.16);
        if (wasHeavySlam) {
          const slamR = (this.currentCharId === 'berserker' ? 5.6 : 4.2) * this.stats.areaMult;
          const slamDmg =
            (this.currentCharId === 'berserker' ? 38 : 22) * this.stats.damageMult * this.stats.areaMult;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
          this.spawnSlashRing(this.playerX, this.playerZ, 0xd8b468, 0.5, slamR, 1.12, 0.36, playerGroundY + 0.16);
          this.spawnBurst(this.playerX, playerGroundY + 0.25, this.playerZ, 0xd8b468, 16, 8.2);
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (!e) continue;
            if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= slamR + e.radius) {
              this.damageEnemy(e, slamDmg, undefined, 5.5, this.playerX, this.playerZ);
            }
          }
        } else {
          this.spawnBurst(this.playerX, playerGroundY + 0.12, this.playerZ, 0x9ca3af, 6, 3.2);
        }
        this.peakAirHeight = 0;
      }
    }
    this.prevGroundY = playerGroundY;

    if (this.collectRing) this.collectRing.visible = true;
    this.playerRig.group.position.set(this.playerX, playerGroundY + this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerRotY;
    const isMoving = speedNow > 0.6;
    if (!this.isGrounded) {
      // Airborne hero pose: knees tucked, arms swept back, wings spread!
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.08, 12, dt);
      this.playerRig.leftLeg.rotation.x = -0.45;
      this.playerRig.rightLeg.rotation.x = 0.38;
      this.playerRig.body.position.y = 0;
      this.playerRig.cloak.rotation.x = 0.62 + Math.sin(this.runTime * 14) * 0.08;
      if (this.playerRig.leftArm) this.playerRig.leftArm.rotation.x = -0.65;
      if (this.playerRig.rightArm) this.playerRig.rightArm.rotation.x = -0.4;
      if (this.playerRig.wings) {
        this.playerRig.wings.rotation.x = 0.2;
        this.playerRig.wings.children.forEach((w, idx) => {
          w.rotation.y = (idx === 0 ? -1 : 1) * (0.28 + Math.sin(this.runTime * 18) * 0.32);
        });
      }
    } else {
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0, 14, dt);
      this.playerRig.leftLeg.rotation.x = isMoving ? Math.sin(this.walkPhase) * 0.68 : 0;
      this.playerRig.rightLeg.rotation.x = isMoving ? -Math.sin(this.walkPhase) * 0.68 : 0;
      this.playerRig.body.position.y = isMoving ? Math.abs(Math.sin(this.walkPhase)) * 0.12 : Math.sin(this.walkPhase) * 0.035;
      this.playerRig.cloak.rotation.x = 0.22 + (isMoving ? Math.min(0.55, speedNow * 0.04) : 0.05) + Math.sin(this.walkPhase * 1.5) * 0.08;
      if (this.playerRig.leftArm) this.playerRig.leftArm.rotation.x = isMoving ? -Math.sin(this.walkPhase) * 0.56 : Math.sin(this.walkPhase) * 0.06;
      if (this.playerRig.rightArm) this.playerRig.rightArm.rotation.x = isMoving ? Math.sin(this.walkPhase) * 0.36 : -0.06;
      if (this.playerRig.wings) {
        this.playerRig.wings.rotation.x = 0;
        this.playerRig.wings.children.forEach((w, idx) => {
          w.rotation.y = (idx === 0 ? -1 : 1) * (0.06 + Math.sin(this.runTime * 3.5) * 0.08);
        });
      }
    }

    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt);
      this.playerRig.weaponPivot.rotation.x = Math.sin((1 - this.swingAnim / Math.max(0.05, this.swingDur)) * Math.PI) * 1.6;
    } else {
      this.playerRig.weaponPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.weaponPivot.rotation.x, 0, 12, dt);
    }

    if (this.playerHitFlash > 0) {
      this.playerHitFlash -= dt;
      for (const m of this.playerRig.flashMaterials) {
        m.emissive.setHex(0xef4444);
        m.emissiveIntensity = 0.8;
      }
    } else {
      for (const m of this.playerRig.flashMaterials) {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }

    const shadowScale = Math.max(0.42, 1 - this.playerY * 0.12) * 2.1;
    this.playerShadow.scale.set(shadowScale, shadowScale, 1);
    this.playerShadow.position.set(this.playerX, playerGroundY + 0.09, this.playerZ);
    this.dashRing.position.set(this.playerX, playerGroundY + 0.11, this.playerZ);
    const dashMat = this.dashRing.material as THREE.MeshBasicMaterial;
    dashMat.opacity = this.isGrounded && this.dashCooldownTimer <= 0 ? 0.38 : 0.1;

    if (this.collectRing) {
      const effR = this.getEffectivePickupRadius();
      this.collectRing.position.set(this.playerX, playerGroundY + 0.12, this.playerZ);
      this.collectRing.scale.setScalar(effR);
      const colMat = this.collectRing.material as THREE.MeshBasicMaterial;
      colMat.opacity = this.activeArtifactBuffs.has('lodestone_ring') ? 0.46 : 0.14;
      colMat.color.setHex(this.activeArtifactBuffs.has('lodestone_ring') ? 0x60a5fa : 0xd8b468);
    }

    // Volcanic lava patch hazards (jump safely over molten pools!)
    for (const lp of this.lavaPatches) {
      const mat = lp.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.65 + Math.sin(this.runTime * 3.5 + lp.pulseOffset) * 0.18;
      if (this.playerY < 0.75 && Math.hypot(this.playerX - lp.x, this.playerZ - lp.z) < lp.radius - 0.35) {
        this.damagePlayer(9);
      }
    }

    // Spawning waves & events
    this.updateSpawners(dt);

    // Weapons & orbiting orbs
    const effHaste = this.getEffectiveHasteMult();
    for (const w of this.activeWeapons) {
      const def = WEAPONS[w.id];
      const effMax = Math.max(0.16, def.baseCooldown / (w.speedMult * effHaste));
      w.maxCooldown = effMax;
      w.cooldown -= dt;
      if (w.cooldown <= 0) {
        w.cooldown = effMax;
        this.fireWeapon(w);
      }
    }
    this.updateOrbVisuals(dt);

    // Entities update
    updateExpansion(this, dt);
    updateField(this, dt);
    keepPressure(this, dt);
    updateAI(this, dt);
    updateShards(this, dt);
    updatePassive(this, dt);
    updateArsenalEffects(dt, this);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.updateTurrets(dt);
    this.updateGems(dt);
    this.updateArtifacts(dt);
    this.updateChestsAndShrines(dt);
    this.updateVfx(dt);

    // Ambient particles & biome scenery animation
    if (this.ambientParticles) {
      this.ambientParticles.position.x = this.playerX * 0.6;
      this.ambientParticles.position.z = this.playerZ * 0.6;
      this.ambientParticles.rotation.y += dt * 0.02;
    }
    if (this.skyDome) {
      this.skyDome.position.set(this.playerX, 0, this.playerZ);
    }
    this.animateEnvironment(this.runTime);

    // Always-behind chase camera (distance ~13, height ~7, looking slightly above & ahead of hero)
    const introEase = this.runTime < 1.15 ? Math.pow(1 - this.runTime / 1.15, 2) : 0;

    // Frame-rate independent damping for hero position & yaw
    this.camFocusX = THREE.MathUtils.damp(this.camFocusX, this.playerX, 10, dt);
    this.camFocusZ = THREE.MathUtils.damp(this.camFocusZ, this.playerZ, 10, dt);

    // Gentle vertical follow during jumps so leaping doesn't yank the horizon
    const jumpFollowTarget = this.isGrounded ? playerGroundY : playerGroundY + this.playerY * 0.22;
    const yFollowRate = this.isGrounded ? 9.0 : 4.2;
    this.camFollowBaseY = THREE.MathUtils.damp(this.camFollowBaseY, jumpFollowTarget, yFollowRate, dt);

    // Shortest-angle yaw damping toward hero facing so the hero's back stays toward the camera
    let yawDiff = this.playerRotY - this.camYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.camYaw += yawDiff * (1 - Math.exp(-8.5 * dt));

    const camFwdX = Math.sin(this.camYaw);
    const camFwdZ = Math.cos(this.camYaw);
    const baseHorizDist = 13.0 + introEase * 7.0;
    const baseHeight = 7.0 + introEase * 4.2;

    const idealCamX = this.camFocusX - camFwdX * baseHorizDist;
    const idealCamZ = this.camFocusZ - camFwdZ * baseHorizDist;
    let targetDist = baseHorizDist;

    // Pull camera closer if a tree, pillar, or rock blocks the sightline
    const rayDx = idealCamX - this.camFocusX;
    const rayDz = idealCamZ - this.camFocusZ;
    const rayLen = Math.hypot(rayDx, rayDz);
    if (rayLen > 0.001) {
      const ux = rayDx / rayLen;
      const uz = rayDz / rayLen;
      for (let i = 0; i < this.propObstacles.length; i++) {
        const obs = this.propObstacles[i];
        const ox = obs.x - this.camFocusX;
        const oz = obs.z - this.camFocusZ;
        const proj = ox * ux + oz * uz;
        const hitR = obs.camR + 0.65;
        if (proj <= 0.3 || proj >= rayLen + hitR) continue;
        const perpSq = ox * ox + oz * oz - proj * proj;
        if (perpSq < hitR * hitR) {
          const tHit = proj - Math.sqrt(hitR * hitR - perpSq);
          if (tHit > 0 && tHit < targetDist) {
            targetDist = Math.max(3.4, tHit - 0.35);
          }
        }
      }
    }

    // Check terrain sightline so hills never obscure the hero or push camera underground
    const sightStartY = this.camFollowBaseY + 2.0;
    const idealCamYRaw = this.camFollowBaseY + baseHeight;
    let extraLift = 0;
    for (let s = 1; s <= 10; s++) {
      const frac = s / 10;
      const sx = this.camFocusX - camFwdX * targetDist * frac;
      const sz = this.camFocusZ - camFwdZ * targetDist * frac;
      const sampleTerrainY = getTerrainHeightAt(sx, sz, this.currentMapId) + 1.0;
      const rayY = sightStartY + (idealCamYRaw - sightStartY) * frac;
      if (sampleTerrainY > rayY) {
        const liftNeeded = (sampleTerrainY - rayY) / Math.max(0.25, frac);
        if (liftNeeded > extraLift) extraLift = liftNeeded;
      }
    }

    const distRate = targetDist < this.camDistCur ? 11.0 : 4.5;
    this.camDistCur = THREE.MathUtils.damp(this.camDistCur, targetDist, distRate, dt);

    const finalCamX = this.camFocusX - camFwdX * this.camDistCur;
    const finalCamZ = this.camFocusZ - camFwdZ * this.camDistCur;
    const camTerrainY = getTerrainHeightAt(finalCamX, finalCamZ, this.currentMapId);
    const desiredCamY = Math.max(camTerrainY + 1.5, idealCamYRaw + Math.min(6.0, extraLift));

    this.camera.position.x = finalCamX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 8.5, dt);
    if (this.camera.position.y < camTerrainY + 1.4) {
      this.camera.position.y = camTerrainY + 1.4;
    }
    this.camera.position.z = finalCamZ;

    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.005) {
      const magShake = this.shakeIntensity * this.save.settings.screenShake * 0.85;
      sx = (Math.random() - 0.5) * magShake;
      sy = (Math.random() - 0.5) * magShake;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    }

    // Look slightly above and ahead of the hero
    const lookX = this.camFocusX + camFwdX * 2.6 + sx;
    const lookY = this.camFollowBaseY + 2.35 + sy;
    const lookZ = this.camFocusZ + camFwdZ * 2.6;
    this.camera.lookAt(lookX, lookY, lookZ);

    // Texel-snapped sun shadow frustum follows player with zero shimmering/flickering
    this.updateSnappedSunLight(this.playerX, playerGroundY, this.playerZ);
    this.updateEnemyShadows();
    this.heroKeyLight.position.set(this.playerX + 2.8, playerGroundY + this.playerY + 4.4, this.playerZ + 4.2);
    this.heroKeyLight.intensity = 6.5;
    this.heroRimLight.position.set(this.playerX - 2.8, playerGroundY + this.playerY + 3.2, this.playerZ - 3.4);
    this.heroRimLight.intensity = 3.5;

    // Final Swarm scaling & timer expiration -> spawn portal to next map!
    if (this.finalSwarmActive) {
      this.finalSwarmTime += dt;
      const tier = Math.floor(this.finalSwarmTime / 60);
      if (tier > this.lastSwarmTier) {
        this.lastSwarmTier = tier;
        this.triggerFlash('#f43f5e', 0.2);
        this.showBanner(`FINAL SWARM · Tier ${tier + 1}`, 'Enemies grew stronger! Enter the Portal!', '#f43f5e');
        sound.playStreak();
      }
    } else if (this.targetTime !== null && this.runTime >= this.targetTime) {
      this.startFinalSwarm('timer');
    }

    // Animate & check entry into Portal to Next Map
    if (this.portal) {
      this.portal.vortex.rotation.z -= dt * 2.2;
      this.portal.ring.rotation.z += dt * 1.4;
      this.portal.beam.rotation.y += dt * 0.9;
      this.portal.vortex.lookAt(this.camera.position.x, this.portal.group.position.y + 2.6, this.camera.position.z);
      const pd = Math.hypot(this.playerX - this.portal.x, this.playerZ - this.portal.z);
      if (pd < 2.8) {
        this.advanceToNextMap();
      }
    }
  }

  private updateSpawners(dt: number): void {
    const minutes = this.stageTime / 60;
    const diff = DIFFICULTY_MULT[this.save.selectedDifficulty];
    const maxEnemies = this.save.settings.graphicsQuality === 'low' ? 85 : this.finalSwarmActive ? 175 : 145;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      // Gentle start during first 30 seconds of each stage, ramping hard during Final Swarm
      const baseInterval = this.finalSwarmActive
        ? Math.max(0.2, 0.55 - (this.finalSwarmTime / 60) * 0.08)
        : this.currentMode === 'boss_rush'
        ? 2.4
        : this.stageTime < 25
        ? 1.95 - (this.stageTime / 25) * 0.45
        : Math.max(0.62, 1.55 - (minutes - 0.35) * 0.11);
      const swarmMult = this.activeMutators.has('swarm_tide') ? 1.45 : 1.0;
      this.spawnTimer = baseInterval / (diff.spawn * swarmMult);

      const batchSize = this.finalSwarmActive
        ? Math.min(11, 4 + Math.floor(this.finalSwarmTime / 30))
        : this.currentMode === 'boss_rush'
        ? 2
        : this.stageTime < 20
        ? 1
        : Math.min(5, 1 + Math.floor(minutes * 0.62));
      for (let i = 0; i < batchSize; i++) {
        if (this.enemies.length >= maxEnemies) break;
        this.spawnEnemy(this.rollEnemyType(minutes));
      }
    }

    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      const bloodMult = this.activeMutators.has('blood_moon') ? 0.75 : 1.0;
      this.eliteTimer = Math.max(22, (42 - minutes * 2) * bloodMult);
      const isMini = minutes >= 3.5 && Math.random() < 0.35;
      if (this.spawnEnemy(isMini ? 'miniboss' : 'elite')) {
        this.showBanner(isMini ? 'Dread Sentinel' : 'Elite Approaching', 'Defeat it for a treasure chest', '#fbbf24');
      }
    }

    if (this.stageTime >= this.nextBossTime && !this.enemies.some((e) => Boolean(e.bossId))) {
      if (this.currentMode === 'boss_rush') {
        const b = BOSS_LIST[this.bossSpawnIndex % BOSS_LIST.length];
        this.spawnBoss(b.id);
        this.bossSpawnIndex += 1;
        this.nextBossTime = this.stageTime + 55;
      } else {
        const mapBoss = MAPS[this.currentMapId].bossId;
        const bossId =
          this.bossSpawnIndex === 0 ? mapBoss
          : this.bossSpawnIndex === 1 ? (Math.random() < 0.5 ? 'pale_mother' : 'hollow_hunter')
          : BOSS_LIST[this.bossSpawnIndex % BOSS_LIST.length].id;
        this.spawnBoss(bossId);
        this.bossSpawnIndex += 1;
        if (this.currentMode === 'classic' && this.targetTime !== null) {
          const stageLen = RUN_LENGTH_SECONDS[this.save.selectedRunLength].seconds;
          this.nextBossTime = this.bossSpawnIndex === 1 ? Math.round(stageLen * 0.9) : this.stageTime + 240;
        } else {
          this.nextBossTime = this.stageTime + 190;
        }
      }
    }

    this.chestTimer -= dt;
    if (this.chestTimer <= 0 && this.chests.length < 3) {
      this.chestTimer = this.currentMode === 'daily' ? 32 : 52;
      const a = Math.random() * Math.PI * 2;
      const r = 12 + Math.random() * 24;
      this.spawnChest(Math.cos(a) * r, Math.sin(a) * r);
    }

    this.shrineTimer -= dt;
    if (this.shrineTimer <= 0 && this.shrines.filter((s) => !s.used).length < 2) {
      this.shrineTimer = 44;
      const kinds: ShrineEntity['kind'][] = ['heal', 'damage', 'magnet'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 22;
      this.spawnShrine(Math.cos(a) * r, Math.sin(a) * r, kind);
    }

    // Spawn field artifacts around the arena so exploration stays rewarding!
    this.artifactTimer -= dt;
    const maxArts = this.activeMutators.has('artifact_storm') ? 5 : 3;
    if (this.artifactTimer <= 0 && this.artifacts.length < maxArts) {
      this.artifactTimer = this.activeMutators.has('artifact_storm')
        ? 14 + Math.random() * 6
        : 28 + Math.random() * 10;
      const a = Math.random() * Math.PI * 2;
      const r = 12 + Math.random() * 26;
      const ax = this.playerX + Math.cos(a) * r;
      const az = this.playerZ + Math.sin(a) * r;
      const dist = Math.hypot(ax, az);
      const maxR = getArenaRadiusAtAngle(Math.atan2(az, ax), this.currentMapId) - 4;
      const s = dist > maxR ? maxR / dist : 1;
      this.spawnArtifact(ax * s, az * s, pickRandomArtifact());
    }

    // Dynamic mid-stage Arena Events for stronger replayability
    if (this.stageTime >= 60 && this.currentMode !== 'boss_rush') {
      this.arenaEventTimer -= dt;
      if (this.arenaEventTimer <= 0) {
        this.arenaEventTimer = 68 + Math.random() * 16;
        const ev = this.arenaEventCount % 4;
        this.arenaEventCount += 1;
        sound.playStreak();
        if (ev === 0) {
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 + Math.random() * 0.6;
            const d = 11 + Math.random() * 10;
            const ax = this.playerX + Math.cos(a) * d;
            const az = this.playerZ + Math.sin(a) * d;
            const mr = getArenaRadiusAtAngle(Math.atan2(az, ax), this.currentMapId) - 4;
            const s = Math.hypot(ax, az) > mr ? mr / Math.hypot(ax, az) : 1;
            this.spawnArtifact(ax * s, az * s, pickRandomArtifact());
          }
          this.showBanner('Event: Artifact Surge', 'Three field relics materialized nearby!', '#38bdf8');
        } else if (ev === 1) {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            const d = 7 + (i % 2) * 5;
            this.spawnGem(this.playerX + Math.cos(a) * d, this.playerZ + Math.sin(a) * d, 10 + this.level * 2, 'gold');
          }
          this.triggerFlash('#fbbf24', 0.14);
          this.showBanner('Event: Golden Rush', 'Bonus coin cache dropped around the arena!', '#fbbf24');
        } else if (ev === 2) {
          this.spawnEnemy('elite');
          this.spawnEnemy('elite');
          const a = Math.random() * Math.PI * 2;
          this.spawnChest(this.playerX + Math.cos(a) * 14, this.playerZ + Math.sin(a) * 14);
          this.triggerFlash('#f43f5e', 0.14);
          this.showBanner('Event: Elite Ambush', 'Twin champions + a treasure chest appeared!', '#f43f5e');
        } else {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const d = 9 + (i % 2) * 4;
            this.spawnGem(this.playerX + Math.cos(a) * d, this.playerZ + Math.sin(a) * d, 24 + this.level * 3, 'xp');
          }
          this.spawnGem(this.playerX + 5, this.playerZ + 4, 35, 'heal');
          this.showBanner('Event: Relic Shower', 'High-value XP crystals & healing dropped!', '#4ade80');
        }
      }
    }
  }

  private rollEnemyType(minutes: number): EnemyType {
    // New horror enemies unlock progressively inside each stage
    const unlocked: EnemyType[] = [];
    if (this.stageTime > 40) unlocked.push('lurker');
    if (this.stageTime > 90) unlocked.push('howler', 'stalker');
    if (this.stageTime > 150) unlocked.push('weaver');
    if (this.stageTime > 210) unlocked.push('juggernaut');
    if (unlocked.length && Math.random() < 0.24) return unlocked[Math.floor(Math.random() * unlocked.length)];
    const r = Math.random();
    // Pure swarmers during the gentle first 22 seconds of each stage
    if (this.stageTime < 22) {
      return 'swarmer';
    }
    if (minutes < 0.75) {
      return r < 0.72 ? 'swarmer' : r < 0.88 ? 'charger' : 'flyer';
    }
    if (minutes < 1.5) {
      if (r < 0.42) return 'swarmer';
      if (r < 0.58) return 'charger';
      if (r < 0.72) return 'flyer';
      if (r < 0.85) return 'brute';
      return 'spitter';
    }
    if (minutes < 3.0) {
      if (r < 0.24) return 'swarmer';
      if (r < 0.36) return 'charger';
      if (r < 0.46) return 'flyer';
      if (r < 0.56) return 'splitter';
      if (r < 0.66) return 'brute';
      if (r < 0.76) return 'spitter';
      if (r < 0.85) return 'exploder';
      if (r < 0.93) return 'assassin';
      return 'shielded';
    }
    if (r < 0.18) return 'swarmer';
    if (r < 0.28) return 'charger';
    if (r < 0.37) return 'flyer';
    if (r < 0.47) return 'splitter';
    if (r < 0.56) return 'brute';
    if (r < 0.64) return 'spitter';
    if (r < 0.72) return 'exploder';
    if (r < 0.8) return 'assassin';
    if (r < 0.87) return 'shielded';
    if (r < 0.93) return 'buffer';
    return 'summoner';
  }

  private updateOrbVisuals(dt: number): void {
    const orbW = undefined as ActiveWeaponState | undefined; // old orbit weapon removed
    if (!orbW || this.orbVisuals.length === 0) return;
    const radius = WEAPONS.arcane_orb.baseRange * orbW.areaMult * this.stats.areaMult;
    const spinSpeed = 3.1 * orbW.speedMult * Math.min(2.2, this.stats.attackSpeedMult);
    const dmg = WEAPONS.arcane_orb.baseDamage * orbW.damageMult;

    for (const o of this.orbVisuals) {
      o.angleOffset += dt * spinSpeed;
      const ox = this.playerX + Math.cos(o.angleOffset) * radius;
      const oz = this.playerZ + Math.sin(o.angleOffset) * radius;
      o.mesh.position.set(ox, 1.15, oz);
      o.mesh.rotation.y += dt * 4.5;
      o.mesh.rotation.x += dt * 2.5;

      for (const [id, cd] of o.hitCooldowns.entries()) {
        if (cd - dt <= 0) o.hitCooldowns.delete(id);
        else o.hitCooldowns.set(id, cd - dt);
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e || o.hitCooldowns.has(e.id)) continue;
        if (Math.hypot(e.x - ox, e.z - oz) <= e.radius + 0.75) {
          o.hitCooldowns.set(e.id, 0.35);
          this.damageEnemy(e, dmg, 'arcane_orb', 5.5);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    // Spatial hash for fast separation
    this.spatialGrid.clear();
    const cellSize = 8; // wide enough for the largest enemy bodies across adjacent cells
    const buffers: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.type === 'buffer') buffers.push({ x: e.x, z: e.z });
      const cx = Math.floor(e.x / cellSize);
      const cz = Math.floor(e.z / cellSize);
      const key = (cx + 128) * 512 + (cz + 128);
      let bucket = this.spatialGrid.get(key);
      if (!bucket) {
        bucket = [];
        this.spatialGrid.set(key, bucket);
      }
      bucket.push(e);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.max(0.001, Math.hypot(dx, dz));
      const nx = dx / dist;
      const nz = dz / dist;

      if (e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.bundle.mainMat.color.setHex(0x7dd3fc);
        // Clear any stuck white hit-flash emissive while frozen!
        e.bundle.mainMat.emissive.setHex(0x38bdf8);
        e.bundle.mainMat.emissiveIntensity = 0.18;
      } else if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.bundle.mainMat.color.setHex(0xffffff);
        e.bundle.mainMat.emissive.setHex(0xffffff);
        e.bundle.mainMat.emissiveIntensity = 0.65;
      } else {
        e.bundle.mainMat.color.setHex(e.bundle.baseColor);
        e.bundle.mainMat.emissive.setHex(e.bundle.baseEmissive);
        e.bundle.mainMat.emissiveIntensity = 0;
      }

      let speedMult = e.freezeTimer > 0 ? 0.12 : 1;
      if (!e.bossId && e.type !== 'buffer' && buffers.length > 0) {
        for (let b = 0; b < buffers.length; b++) {
          if (Math.hypot(e.x - buffers[b].x, e.z - buffers[b].z) < 7.5) {
            speedMult *= 1.38;
            break;
          }
        }
      }

      if (e.bossId) {
        // Final phase below 22% HP: a short, clearly telegraphed last stand.
        if (e.phase === 2 && e.hp <= e.maxHp * 0.22) {
          e.phase = 3;
          e.speed *= 1.12;
          this.showBanner(`${BOSSES[e.bossId].name}: FINAL FORM`, 'Final phase · Keep moving and watch the gaps', '#fbbf24');
          this.spawnSlashRing(e.x, e.z, 0xfbbf24, 1.2, 13, 1.45, 0.62);
          this.spawnBurst(e.x, 3.5, e.z, BOSSES[e.bossId].accentHex, 42, 11);
          this.triggerFlash('#fbbf24', 0.3);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.82);
          sound.playBossHorn();
        }
        // Boss AI with Phase 2 enrage below 50% HP!
        if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
          e.phase = 2;
          e.speed *= 1.24;
          this.showBanner(`${BOSSES[e.bossId].name} Enraged`, 'Phase 2 · Attacks intensify', '#ef4444');
          this.spawnSlashRing(e.x, e.z, 0xf43f5e, 1, 10, 1.3, 0.5);
          this.spawnSlashRing(e.x, e.z, 0xfbbf24, 0.7, 5.5, 1.8, 0.42, 0.34);
          this.spawnBurst(e.x, 3.2, e.z, 0xf43f5e, 28, 9);
          this.triggerFlash('#ef4444', 0.28);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
          sound.playBossHorn();
        }
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiTimer = e.phase === 3 ? 2.75 : e.phase === 2 ? 2.8 : 3.4;
          const pattern = Math.random();
          if (e.phase === 2) {
            for (let k = 1; k <= 3; k++) {
              this.spawnZone(e.x + dx * (k / 3), e.z + dz * (k / 3), 3, 0.8 + k * 0.25, Math.round(e.damage * 0.6), 'boss_slam');
            }
          }
          if (e.phase === 3) {
            // Rotating eight-point hazard ring with a deliberate two-slot escape route.
            // Telegraphs remain visible before damage resolves through the zone lifetime.
            const offset = Math.random() * Math.PI * 2;
            const safeGap = Math.floor(Math.random() * 8);
            for (let k = 0; k < 8; k++) {
              if (k === safeGap || k === (safeGap + 1) % 8) continue;
              const a = offset + (k / 8) * Math.PI * 2;
              let zx = this.playerX + Math.cos(a) * 8.5;
              let zz = this.playerZ + Math.sin(a) * 8.5;
              // Keep the complete hazard ring inside the playable boundary.
              const zr = Math.hypot(zx, zz);
              const zMax = getArenaRadiusAtAngle(Math.atan2(zz, zx), this.currentMapId) - 3.0;
              if (zr > zMax && zr > 0) {
                zx *= zMax / zr;
                zz *= zMax / zr;
              }
              this.spawnZone(zx, zz, 2.65, 1.35, Math.round(e.damage * 0.62), 'boss_slam');
            }
            const aim = Math.atan2(dz, dx);
            for (const off of [-0.28, 0, 0.28]) {
              this.spawnEnemyOrb(e.x, e.z, Math.cos(aim + off) * 10.5, Math.sin(aim + off) * 10.5, Math.round(e.damage * 0.48), BOSSES[e.bossId].accentHex);
            }
          }
          if (e.phase === 3) {
            // Final-phase pattern above is the complete attack for this cycle.
          } else if (e.bossId === 'pale_mother' && pattern < 0.65) {
            if (pattern < 0.33 && this.enemies.length < 110) {
              const count = e.phase === 2 ? 4 : 2;
              for (let m = 0; m < count; m++) {
                const a = (m / count) * Math.PI * 2;
                let sx = e.x + Math.cos(a) * 3.8;
                let sz = e.z + Math.sin(a) * 3.8;
                const sr = Math.hypot(sx, sz);
                const sMax = getArenaRadiusAtAngle(Math.atan2(sz, sx), this.currentMapId) - 2.5;
                if (sr > sMax) {
                  sx *= sMax / sr;
                  sz *= sMax / sr;
                }
                this.spawnEnemy('lurker', undefined, sx, sz);
              }
              this.spawnBurst(e.x, 1.8, e.z, BOSSES[e.bossId].accentHex, 16, 7);
            } else {
              // Ring of rot with a two-slot escape gap
              const gap = Math.floor(Math.random() * 10);
              for (let m = 0; m < 10; m++) {
                if (m === gap || m === (gap + 1) % 10) continue;
                const a = (m / 10) * Math.PI * 2;
                let zx = this.playerX + Math.cos(a) * 7;
                let zz = this.playerZ + Math.sin(a) * 7;
                const zr = Math.hypot(zx, zz);
                const zMax = getArenaRadiusAtAngle(Math.atan2(zz, zx), this.currentMapId) - 2.2;
                if (zr > zMax) {
                  zx *= zMax / zr;
                  zz *= zMax / zr;
                }
                this.spawnZone(zx, zz, 2.6, 1.3, e.damage, 'boss_slam');
              }
            }
          } else if (e.bossId === 'hollow_hunter' && pattern < 0.65) {
            // Backstab blink clamped safely inside the arena with crimson telegraph warning
            this.spawnSlashRing(e.x, e.z, 0xff2a2a, 0.8, 4.4, 1.2, 0.36);
            this.spawnBurst(e.x, 2.2, e.z, 0xff2a2a, 20, 9);
            let tx = this.playerX + nx * 8;
            let tz = this.playerZ + nz * 8;
            const tr = Math.hypot(tx, tz);
            const bossMaxR = getArenaRadiusAtAngle(Math.atan2(tz, tx), this.currentMapId) - 4.0;
            if (tr > bossMaxR) {
              tx *= bossMaxR / tr;
              tz *= bossMaxR / tr;
            }
            e.x = tx;
            e.z = tz;
            this.spawnSlashRing(e.x, e.z, 0xff2a2a, 0.8, 5.2, 1.4, 0.42);
            this.spawnBurst(e.x, 2.2, e.z, 0xff2a2a, 20, 9);
            this.spawnZone(this.playerX, this.playerZ, 4.2, 1.0, e.damage, 'boss_slam');
            if (e.phase === 2) {
              const aim = Math.atan2(this.playerZ - e.z, this.playerX - e.x);
              for (const off of [-0.24, 0, 0.24]) {
                this.spawnEnemyOrb(e.x, e.z, Math.cos(aim + off) * 12.5, Math.sin(aim + off) * 12.5, Math.round(e.damage * 0.65), 0xff2a2a);
              }
            }
            sound.playTeleport();
          } else if (e.bossId === 'elder_bramble' && pattern < 0.52) {
            // Antlered Bone-Wave: 3-lane advancing slam line toward player
            const aim = Math.atan2(dz, dx);
            const perpX = -Math.sin(aim);
            const perpZ = Math.cos(aim);
            const lanes = e.phase === 2 ? [-3.4, 0, 3.4] : [-2.6, 2.6];
            for (const lane of lanes) {
              for (let s = 1; s <= 3; s++) {
                let zx = e.x + Math.cos(aim) * (s * 4.6) + perpX * lane;
                let zz = e.z + Math.sin(aim) * (s * 4.6) + perpZ * lane;
                const zr = Math.hypot(zx, zz);
                const zMax = getArenaRadiusAtAngle(Math.atan2(zz, zx), this.currentMapId) - 2.0;
                if (zr > zMax) {
                  zx *= zMax / zr;
                  zz *= zMax / zr;
                }
                this.spawnZone(zx, zz, 2.5, 0.72 + s * 0.26, Math.round(e.damage * 0.8), 'boss_slam');
              }
            }
            this.spawnBurst(e.x, 3.0, e.z, BOSSES[e.bossId].accentHex, 18, 9);
          } else if (e.bossId === 'cinder_colossus' && pattern < 0.56) {
            // Volcanic Meteor Shower: staggered slam rings clustered around player path
            const meteors = e.phase === 2 ? 7 : 4;
            for (let m = 0; m < meteors; m++) {
              const ma = (m / meteors) * Math.PI * 2 + Math.random() * 0.6;
              const mr = m === 0 ? 0 : 3.2 + Math.random() * 6.5;
              let zx = this.playerX + Math.cos(ma) * mr;
              let zz = this.playerZ + Math.sin(ma) * mr;
              const zr = Math.hypot(zx, zz);
              const zMax = getArenaRadiusAtAngle(Math.atan2(zz, zx), this.currentMapId) - 2.0;
              if (zr > zMax) {
                zx *= zMax / zr;
                zz *= zMax / zr;
              }
              this.spawnZone(zx, zz, 3.1, 0.92 + m * 0.14, Math.round(e.damage * 0.85), 'boss_slam');
            }
            this.spawnSlashRing(e.x, e.z, 0xff6229, 0.9, 6.5, 1.3, 0.42);
          } else if (e.bossId === 'glacial_leviathan' && pattern < 0.56) {
            // Shattering Frost Cross: rotating '+' or 'x' ice slam lines leaving dodge wedges
            const baseRot = e.phase === 2 ? Math.PI * 0.25 * (Math.random() < 0.5 ? 1 : 0) : 0;
            for (let arm = 0; arm < 4; arm++) {
              const a = baseRot + arm * (Math.PI * 0.5);
              for (let s = 1; s <= 2; s++) {
                let zx = this.playerX + Math.cos(a) * (s * 4.2);
                let zz = this.playerZ + Math.sin(a) * (s * 4.2);
                const zr = Math.hypot(zx, zz);
                const zMax = getArenaRadiusAtAngle(Math.atan2(zz, zx), this.currentMapId) - 2.0;
                if (zr > zMax) {
                  zx *= zMax / zr;
                  zz *= zMax / zr;
                }
                this.spawnZone(zx, zz, 2.4, 0.88 + s * 0.22, Math.round(e.damage * 0.8), 'boss_slam');
              }
            }
            const aim = Math.atan2(dz, dx);
            for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
              this.spawnEnemyOrb(e.x, e.z, Math.cos(aim + off) * 11, Math.sin(aim + off) * 11, Math.round(e.damage * 0.62), BOSSES[e.bossId].accentHex);
            }
          } else if (e.bossId === 'void_overlord' && pattern < 0.48) {
            // Void Overlord rift teleport near player + counter-rotating void spiral
            this.spawnSlashRing(e.x, e.z, 0xc084fc, 0.6, 4.2, 1.3, 0.36);
            const a = Math.random() * Math.PI * 2;
            const dRing = e.phase === 2 ? 9.5 : 12.5;
            const nxPos = this.playerX + Math.cos(a) * dRing;
            const nzPos = this.playerZ + Math.sin(a) * dRing;
            const rLim = Math.hypot(nxPos, nzPos);
            const bossMaxR = getArenaRadiusAtAngle(Math.atan2(nzPos, nxPos), this.currentMapId) - 4.0;
            e.x = rLim > bossMaxR ? (nxPos / rLim) * bossMaxR : nxPos;
            e.z = rLim > bossMaxR ? (nzPos / rLim) * bossMaxR : nzPos;
            this.spawnSlashRing(e.x, e.z, 0x22d3ee, 0.6, 4.8, 1.4, 0.38);
            this.spawnBurst(e.x, 1.6, e.z, 0xc084fc, 16, 10);
            const count = e.phase === 2 ? 10 : 6;
            for (let s = 0; s < count; s++) {
              const sa = (s / count) * Math.PI * 2;
              this.spawnEnemyOrb(e.x, e.z, Math.cos(sa) * 9.5, Math.sin(sa) * 9.5, Math.round(e.damage * 0.6), 0xe3b859);
              if (e.phase === 2) {
                this.spawnEnemyOrb(e.x, e.z, Math.cos(sa + 0.32) * 7.2, Math.sin(sa + 0.32) * 7.2, Math.round(e.damage * 0.55), 0xa855f7);
              }
            }
            sound.playTeleport();
          } else if (pattern < 0.36) {
            // Telegraphed shockwave slam under player
            this.spawnZone(this.playerX, this.playerZ, 5.2, 1.05, e.damage, 'boss_slam');
          } else if (pattern < 0.72) {
            // Radial orb spiral
            const shots = e.phase === 2 ? 12 : 8;
            const offset = Math.random() * Math.PI;
            for (let s = 0; s < shots; s++) {
              const a = offset + (s / shots) * Math.PI * 2;
              this.spawnEnemyOrb(e.x, e.z, Math.cos(a) * 10, Math.sin(a) * 10, Math.round(e.damage * 0.7), BOSSES[e.bossId].accentHex);
            }
          } else {
            // Minion call
            const mCount = e.phase === 2 ? 5 : 3;
            for (let m = 0; m < mCount; m++) {
              const a = (m / mCount) * Math.PI * 2;
              this.spawnEnemy('swarmer', undefined, e.x + Math.cos(a) * 3.5, e.z + Math.sin(a) * 3.5);
            }
          }
        }
        e.x += nx * e.speed * speedMult * dt;
        e.z += nz * e.speed * speedMult * dt;
      } else if (e.type === 'charger') {
        e.aiTimer -= dt;
        if (e.state === 'chase') {
          e.x += nx * e.speed * speedMult * dt;
          e.z += nz * e.speed * speedMult * dt;
          if (dist < 12 && e.aiTimer <= 0) {
            e.state = 'windup';
            e.aiTimer = 0.52;
            e.chargeDirX = nx;
            e.chargeDirZ = nz;
          }
        } else if (e.state === 'windup') {
          e.bundle.mainMat.color.setHex(0xfef08a);
          if (e.aiTimer <= 0) {
            e.state = 'charge';
            e.aiTimer = 0.55;
          }
        } else {
          e.x += e.chargeDirX * e.speed * 3.1 * speedMult * dt;
          e.z += e.chargeDirZ * e.speed * 3.1 * speedMult * dt;
          if (e.aiTimer <= 0) {
            e.state = 'chase';
            e.aiTimer = 2.6;
          }
        }
      } else if (e.type === 'spitter') {
        const desired = 12;
        if (dist > desired + 2) {
          e.x += nx * e.speed * speedMult * dt;
          e.z += nz * e.speed * speedMult * dt;
        } else if (dist < desired - 3) {
          e.x -= nx * e.speed * 0.7 * speedMult * dt;
          e.z -= nz * e.speed * 0.7 * speedMult * dt;
        }
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 24) {
          e.aiTimer = 2.4;
          this.spawnEnemyOrb(e.x, e.z, nx * 10.5, nz * 10.5, e.damage, 0x86efac);
        }
      } else if (e.type === 'stalker') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist > 5 && dist < 22) {
          e.aiTimer = 5;
          this.spawnBurst(e.x, 1.2, e.z, 0xff2a2a, 10, 6);
          // Reappear on the far side of the player, with room to react
          e.x = this.playerX + nx * 5;
          e.z = this.playerZ + nz * 5;
          this.spawnBurst(e.x, 1.2, e.z, 0xff2a2a, 10, 6);
          sound.playTeleport();
        } else {
          e.x += nx * e.speed * speedMult * dt;
          e.z += nz * e.speed * speedMult * dt;
        }
      } else if (e.type === 'lurker') {
        e.aiTimer -= dt;
        if (e.state === 'chase') {
          e.x += nx * e.speed * speedMult * dt;
          e.z += nz * e.speed * speedMult * dt;
          if (dist < 9 && e.aiTimer <= 0) {
            e.state = 'windup';
            e.aiTimer = 0.6;
            this.spawnSlashRing(e.x, e.z, 0xbef264, 0.4, 2, 1.2, 0.5);
          }
        } else if (e.state === 'windup') {
          if (e.aiTimer <= 0) {
            e.state = 'charge';
            e.aiTimer = 0.4;
            e.chargeDirX = nx;
            e.chargeDirZ = nz;
          }
        } else {
          e.x += e.chargeDirX * 19 * speedMult * dt;
          e.z += e.chargeDirZ * 19 * speedMult * dt;
          if (e.aiTimer <= 0) {
            e.state = 'chase';
            e.aiTimer = 3;
          }
        }
      } else if (e.type === 'howler' || e.type === 'weaver') {
        const circle = e.type === 'weaver';
        const toward = dist > 13 ? 1 : dist < 8 ? -0.7 : 0;
        const orbit = circle ? (e.id.toString().length % 2 ? 0.8 : -0.8) : 0;
        e.x += (nx * toward - nz * orbit) * e.speed * speedMult * dt;
        e.z += (nz * toward + nx * orbit) * e.speed * speedMult * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 20) {
          e.aiTimer = circle ? 2.2 : 3.6;
          const base = Math.atan2(nz, nx);
          for (const off of circle ? [0] : [-0.35, 0, 0.35]) {
            this.spawnEnemyOrb(e.x, e.z, Math.cos(base + off) * 9, Math.sin(base + off) * 9, e.damage, circle ? 0xa855f7 : 0xfb7185);
          }
        }
      } else if (e.type === 'juggernaut') {
        e.x += nx * e.speed * speedMult * dt;
        e.z += nz * e.speed * speedMult * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 8) {
          e.aiTimer = 4.5;
          this.spawnZone(e.x, e.z, 4.6, 1.0, e.damage, 'boss_slam');
        }
      } else if (e.type === 'assassin') {
        // Curve sideways to flank
        const side = Math.sin(this.runTime * 1.4 + e.animSeed);
        const dirX = nx - nz * 0.55 * side;
        const dirZ = nz + nx * 0.55 * side;
        const dirLen = Math.hypot(dirX, dirZ);
        e.x += (dirX / dirLen) * e.speed * speedMult * dt;
        e.z += (dirZ / dirLen) * e.speed * speedMult * dt;
      } else if (e.type === 'summoner') {
        if (dist > 14) {
          e.x += nx * e.speed * speedMult * dt;
          e.z += nz * e.speed * speedMult * dt;
        }
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && this.enemies.length < 130) {
          e.aiTimer = 5.5;
          this.spawnEnemy('swarmer', undefined, e.x + 1.5, e.z);
          this.spawnEnemy('swarmer', undefined, e.x - 1.5, e.z);
          this.spawnSlashRing(e.x, e.z, 0xe879f9, 0.4, 2.2, 1.2, 0.3);
        }
      } else if (e.type === 'exploder' && dist < 2.3) {
        this.spawnSlashRing(e.x, e.z, 0xf97316, 0.5, 4.2, 1.1, 0.3);
        this.spawnBurst(e.x, 0.8, e.z, 0xfde047, 16, 10);
        sound.playExplosion();
        if (dist < 4.1) this.damagePlayer(e.damage);
        this.entityGroup.remove(e.bundle.group);
        this.disposeObjectTree(e.bundle.group);
        this.enemies.splice(i, 1);
        continue;
      } else if (e.type === 'miniboss') {
        e.x += nx * e.speed * speedMult * dt;
        e.z += nz * e.speed * speedMult * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 14) {
          e.aiTimer = 4.2;
          this.spawnZone(e.x, e.z, 5.4, 0.9, e.damage, 'boss_slam');
        }
      } else {
        e.x += nx * e.speed * speedMult * dt;
        e.z += nz * e.speed * speedMult * dt;
      }

      // Knockback velocity decay
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= Math.max(0, 1 - dt * 8);
      e.vz *= Math.max(0, 1 - dt * 8);

      // Neighbor separation: sum all pushes, then apply one capped, dt-scaled step
      const cx = Math.floor(e.x / cellSize);
      const cz = Math.floor(e.z / cellSize);
      let pushX = 0;
      let pushZ = 0;
      for (let gx = -1; gx <= 1; gx++) {
        for (let gz = -1; gz <= 1; gz++) {
          const bucket = this.spatialGrid.get((cx + gx + 128) * 512 + (cz + gz + 128));
          if (!bucket) continue;
          for (const o of bucket) {
            if (o === e || o.hp <= 0) continue;
            const sx = e.x - o.x;
            const sz = e.z - o.z;
            const d2 = sx * sx + sz * sz;
            const minR = e.radius + o.radius;
            if (d2 >= minR * minR) continue;
            // Heavier bodies (bosses, brutes) yield less
            const share = (o.radius * o.radius) / (e.radius * e.radius + o.radius * o.radius);
            if (d2 <= 0.0001) {
              const angle = e.animSeed - o.animSeed;
              pushX += Math.cos(angle) * minR * share;
              pushZ += Math.sin(angle) * minR * share;
              continue;
            }
            const d = Math.sqrt(d2);
            pushX += (sx / d) * (minR - d) * share;
            pushZ += (sz / d) * (minR - d) * share;
          }
        }
      }
      const pushLen = Math.hypot(pushX, pushZ);
      if (pushLen > 0.0001) {
        const step = Math.min(pushLen * (1 - Math.exp(-18 * dt)), 9 * dt);
        e.x += (pushX / pushLen) * step;
        e.z += (pushZ / pushLen) * step;
      }

      // Solid scenery: slide around it using spatial grid (bosses smash through)
      if (!e.bossId && e.type !== 'flyer' && e.type !== 'weaver') {
        const obsList = this.getNearbyObstacles(e.x, e.z);
        if (obsList) {
          for (let oi = 0; oi < obsList.length; oi++) {
            const obs = obsList[oi];
            const ox = e.x - obs.x;
            const oz = e.z - obs.z;
            const min = obs.r + e.radius * 0.8;
            if (Math.abs(ox) >= min || Math.abs(oz) >= min) continue;
            const d = Math.hypot(ox, oz);
            if (d >= min || d < 0.001) continue;
            e.x = obs.x + (ox / d) * min;
            e.z = obs.z + (oz / d) * min;
            // Sideways nudge so enemies do not stick on the far side
            const side = e.animSeed % 2 > 1 ? 1 : -1;
            e.x += (-oz / d) * side * e.speed * dt;
            e.z += (ox / d) * side * e.speed * dt;
          }
        }
      }

      // Clamp to irregular arena
      const er = Math.hypot(e.x, e.z);
      const eMaxR = getArenaRadiusAtAngle(Math.atan2(e.z, e.x), this.currentMapId) - 1.0;
      if (er > eMaxR) {
        e.x *= eMaxR / er;
        e.z *= eMaxR / er;
      }

      // Face the charge direction while charging, and turn smoothly
      const charging = e.type === 'charger' && e.state !== 'chase';
      const targetRot = charging ? Math.atan2(e.chargeDirX, e.chargeDirZ) : Math.atan2(nx, nz);
      const turn = Math.atan2(Math.sin(targetRot - e.rotY), Math.cos(targetRot - e.rotY));
      e.rotY += turn * (1 - Math.exp(-12 * dt));
      // Ground enemies cling to the rim and climb up before they can cross a platform
      let egY = getTerrainHeightAt(e.x, e.z, this.currentMapId);
      const rock = platformAt(e.x, e.z);
      const climber = e as EnemyEntity & { climb?: number };
      if (rock && !e.bossId && e.type !== 'flyer') {
        climber.climb = Math.min(rock.h, (climber.climb ?? 0) + 1.3 * dt);
        if (climber.climb < rock.h) {
          const cd = Math.hypot(e.x - rock.x, e.z - rock.z) || 1;
          if (cd < rock.r - 0.15) {
            e.x = rock.x + ((e.x - rock.x) / cd) * (rock.r - 0.15);
            e.z = rock.z + ((e.z - rock.z) / cd) * (rock.r - 0.15);
          }
          egY = getTerrainHeightAt(e.x, e.z, this.currentMapId) - rock.h + climber.climb;
        }
      } else {
        climber.climb = 0;
      }
      e.bundle.group.position.set(e.x, egY, e.z);
      e.bundle.group.rotation.y = e.rotY;
      e.bundle.body.position.y =
        e.type === 'flyer'
          ? 0.95 + Math.sin(this.runTime * 7.5 + e.animSeed) * 0.24
          : e.type === 'weaver'
            ? 0.72 + Math.sin(this.runTime * 4.8 + e.animSeed) * 0.16
            : e.type === 'summoner' || e.type === 'buffer'
              ? 0.34 + Math.sin(this.runTime * 3.6 + e.animSeed) * 0.12
              : Math.abs(Math.sin(this.runTime * 6.5 + e.animSeed)) * (e.bossId ? 0.22 : 0.12);
      if (e.bundle.spinParts) {
        for (const s of e.bundle.spinParts) {
          s.obj.rotation[s.axis] += s.speed * dt;
        }
      }
      if (e.bundle.flapParts) {
        for (const f of e.bundle.flapParts) {
          f.obj.rotation[f.axis] =
            f.base + Math.sin(this.runTime * f.speed + e.animSeed + f.phase) * f.amp;
        }
      }
      if (e.bundle.bobParts) {
        for (const b of e.bundle.bobParts) {
          b.obj.position.y =
            b.baseY + Math.sin(this.runTime * b.speed + e.animSeed + b.phase) * b.amp;
        }
      }
      // Recheck after movement and separation so stale pre-move distance
      // cannot apply contact damage from several units away.
      const contactDist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      if (contactDist < e.radius + 0.62 && this.playerY < 1.35) {
        this.damagePlayer(e.damage);
      }
    }
  }

  private spawnEnemyOrb(x: number, z: number, vx: number, vz: number, damage: number, color: number): void {
    const mesh = new THREE.Mesh(this.projGeoSphere, new THREE.MeshBasicMaterial({ color: hdrColor(color, 1.65) }));
    mesh.scale.setScalar(0.85);
    mesh.position.set(x, 1.0, z);
    this.vfxGroup.add(mesh);
    this.projectiles.push({
      mesh,
      x,
      y: 1.0,
      z,
      vx,
      vy: 0,
      vz,
      damage,
      radius: 0.45,
      life: 3.4,
      maxLife: 3.4,
      pierce: 1,
      fromEnemy: true,
      kind: 'enemy_orb',
      hitIds: new Set(),
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.homing && !p.fromEnemy) {
        const t = this.findNearestEnemy(p.x, p.z, 18, p.hitIds);
        if (t) {
          const sp = Math.hypot(p.vx, p.vz);
          const tx = t.x - p.x;
          const tz = t.z - p.z;
          const tl = Math.max(0.01, Math.hypot(tx, tz));
          p.vx = THREE.MathUtils.lerp(p.vx, (tx / tl) * sp, dt * 6);
          p.vz = THREE.MathUtils.lerp(p.vz, (tz / tl) * sp, dt * 6);
        }
      }

      if (p.kind === 'flask') {
        p.vy -= 26 * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'boomerang') {
        p.mesh.rotation.y += dt * 16;
        if (!p.returning && p.life < p.maxLife * 0.55) {
          p.returning = true;
          p.hitIds.clear();
        }
        if (p.returning) {
          const tx = this.playerX - p.x;
          const tz = this.playerZ - p.z;
          const d = Math.max(0.01, Math.hypot(tx, tz));
          p.vx = (tx / d) * 23;
          p.vz = (tz / d) * 23;
          if (d < 1.3) p.life = 0;
        }
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.kind !== 'flask') {
        p.y = getTerrainHeightAt(p.x, p.z, this.currentMapId) + 1.0;
      } else {
        const floorY = getTerrainHeightAt(p.x, p.z, this.currentMapId) + 0.25;
        if (p.y < floorY) p.y = floorY;
      }
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.life <= 0;

      if (p.kind === 'flask' && remove) {
        sound.playFlask();
        this.spawnZone(
          p.x,
          p.z,
          p.area || 4,
          p.evolved === 'plague_vortex' ? 4.8 : 3.8,
          p.damage,
          p.evolved === 'plague_vortex' ? 'plague_vortex' : 'poison',
          p.weaponId
        );
      } else if (p.fromEnemy) {
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < p.radius + 0.6) {
          this.damagePlayer(p.damage);
          remove = true;
        }
      } else if (p.kind !== 'flask') {
        if (p.kind === 'wind') {
          p.mesh.scale.setScalar(1 + (1 - Math.max(0, p.life / p.maxLife)) * 0.45);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife) * 0.9;
        }
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e || p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) <= p.radius + e.radius) {
            p.hitIds.add(e.id);
            if (p.kind === 'ice_spear') {
              e.freezeTimer = Math.max(e.freezeTimer, e.bossId ? 1.0 : 2.1);
            }
            this.damageEnemy(
              e,
              p.damage,
              p.weaponId,
              p.kind === 'fire' || p.kind === 'wind' || p.kind === 'sun_lance' ? 4 : 2,
              p.x,
              p.z
            );
            if (p.explosive) {
              this.spawnSlashRing(p.x, p.z, 0xff6b2c, 0.3, 3.2, 1.1, 0.2);
              const blastTargets = this.enemies.filter(
                (o) => o && o !== e && o.hp > 0 && Math.hypot(o.x - p.x, o.z - p.z) < 3.2 + o.radius
              );
              for (let k = 0; k < blastTargets.length; k++) {
                this.damageEnemy(blastTargets[k], p.damage * 0.55, p.weaponId, 3, p.x, p.z);
              }
            }
            p.pierce -= 1;
            if (p.pierce <= 0) {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        this.vfxGroup.remove(p.mesh);
        this.disposeObjectTree(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateZones(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;

      if (z.kind === 'meteor') {
        const progress = 1 - Math.max(0, z.life / z.maxLife);
        const gy = getTerrainHeightAt(z.x, z.z, this.currentMapId);
        if (z.extraMesh) {
          z.extraMesh.position.y = gy + 22 * (1 - progress);
        }
        if (z.life <= 0) {
          sound.playExplosion();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
          this.spawnSlashRing(z.x, z.z, 0xfb7185, 0.5, z.radius * 1.1, 1.2, 0.32);
          this.spawnBurst(z.x, gy + 0.6, z.z, 0xff7b29, 18, 11);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius + e.radius) {
              this.damageEnemy(e, z.damage, z.weaponId, 10, z.x, z.z);
            }
          }
          if (z.extraMesh) {
            this.vfxGroup.remove(z.extraMesh);
            this.disposeObjectTree(z.extraMesh);
          }
          this.vfxGroup.remove(z.mesh);
          this.disposeObjectTree(z.mesh);
          this.zones.splice(i, 1);
        }
        continue;
      }

      if (z.kind === 'boss_slam') {
        const pulse = 1 - Math.max(0, z.life / z.maxLife);
        z.mesh.scale.setScalar(0.35 + pulse * 0.65);
        if (z.life <= 0) {
          sound.playExplosion();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
          this.spawnBurst(z.x, getTerrainHeightAt(z.x, z.z, this.currentMapId) + 0.45, z.z, 0xf43f5e, 14, 9);
          // Players can time a jump over ground shockwave slams!
          if (this.playerY < 1.35 && Math.hypot(this.playerX - z.x, this.playerZ - z.z) <= z.radius) {
            this.damagePlayer(z.damage);
          }
          this.vfxGroup.remove(z.mesh);
          this.disposeObjectTree(z.mesh);
          this.zones.splice(i, 1);
        }
        continue;
      }

      if (z.kind === 'gravity' || z.kind === 'plague_vortex') {
        z.mesh.rotation.z += dt * 3.8;
        for (const e of this.enemies) {
          if (e.bossId) continue;
          const dx = z.x - e.x;
          const dz = z.z - e.z;
          const d = Math.hypot(dx, dz);
          if (d < z.radius && d > 0.3) {
            e.x += (dx / d) * 6.5 * dt;
            e.z += (dz / d) * 6.5 * dt;
          }
        }
      }

      z.tickTimer -= dt;
      if (z.tickTimer <= 0 && (z.kind === 'poison' || z.kind === 'plague_vortex')) {
        z.tickTimer = 0.42;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius + e.radius) {
            this.damageEnemy(e, z.damage, z.weaponId, 0);
          }
        }
      }

      if (z.life <= 0) {
        if (z.kind === 'gravity') {
          sound.playExplosion();
          this.spawnSlashRing(z.x, z.z, 0xc084fc, 0.5, z.radius * 1.15, 1.25, 0.35);
          this.spawnBurst(z.x, getTerrainHeightAt(z.x, z.z, this.currentMapId) + 0.9, z.z, 0xa78bfa, 16, 10);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius + e.radius) {
              this.damageEnemy(e, z.damage, z.weaponId, 8, z.x, z.z);
            }
          }
        }
        this.vfxGroup.remove(z.mesh);
        this.disposeObjectTree(z.mesh);
        this.zones.splice(i, 1);
      }
    }
  }

  private updateTurrets(dt: number): void {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      t.crystal.rotation.y += dt * 3;
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        const ty = getTerrainHeightAt(t.x, t.z, this.currentMapId);
        if (t.kind === 'tesla') {
          const pulseR = t.area ?? 5.5;
          const hits = this.enemies.filter(
            (e) => e.hp > 0 && Math.hypot(e.x - t.x, e.z - t.z) <= pulseR + e.radius
          );
          if (hits.length > 0) {
            t.fireTimer = 1.05;
            sound.playLightning();
            this.spawnSlashRing(t.x, t.z, 0x38bdf8, 0.4, pulseR, 1.08, 0.3);
            const pts: THREE.Vector3[] = [new THREE.Vector3(t.x, ty + 1.55, t.z)];
            for (let k = 0; k < Math.min(5, hits.length); k++) {
              pts.push(new THREE.Vector3(hits[k].x, getTerrainHeightAt(hits[k].x, hits[k].z, this.currentMapId) + 1.1, hits[k].z));
              this.damageEnemy(hits[k], t.damage, 'tesla_coil', 1.8, t.x, t.z);
            }
            this.spawnLightningLine(pts, 0x7dd3fc);
          } else {
            t.fireTimer = 0.25;
          }
        } else {
          const target = this.findNearestEnemy(t.x, t.z, t.range);
          if (target) {
            t.fireTimer = 0.62;
            const dx = target.x - t.x;
            const dz = target.z - t.z;
            const d = Math.max(0.01, Math.hypot(dx, dz));
            const mesh = new THREE.Mesh(
              this.projGeoSphere,
              new THREE.MeshBasicMaterial({ color: 0x2dd4bf })
            );
            mesh.scale.setScalar(0.6);
            mesh.position.set(t.x, ty + 1.25, t.z);
            this.vfxGroup.add(mesh);
            this.projectiles.push({
              mesh,
              x: t.x,
              y: ty + 1.25,
              z: t.z,
              vx: (dx / d) * 24,
              vy: 0,
              vz: (dz / d) * 24,
              damage: t.damage,
              radius: 0.45,
              life: 1.1,
              maxLife: 1.1,
              pierce: 1,
              fromEnemy: false,
              weaponId: 'spirit_turret',
              kind: 'turret_bolt',
              hitIds: new Set(),
            });
          }
        }
      }
      if (t.life <= 0) {
        this.vfxGroup.remove(t.group);
        this.disposeObjectTree(t.group);
        this.turrets.splice(i, 1);
      }
    }
  }

  private updateGems(dt: number): void {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.playerX - g.x;
      const dz = this.playerZ - g.z;
      const d = Math.hypot(dx, dz);

      if (d <= this.getEffectivePickupRadius()) {
        g.magnetized = true;
      }

      if (g.magnetized && d > 0.05) {
        const pull = 19;
        g.x += (dx / d) * pull * dt;
        g.z += (dz / d) * pull * dt;
      }

      g.mesh.position.set(g.x, getTerrainHeightAt(g.x, g.z, this.currentMapId), g.z);
      if (g.crystal) {
        g.crystal.position.y = 0.42 + Math.sin(this.runTime * 4.2 + g.bobSeed) * 0.11;
        g.crystal.rotation.y += dt * 2.8;
      } else {
        g.mesh.position.y = getTerrainHeightAt(g.x, g.z, this.currentMapId) + 0.34 + Math.sin(this.runTime * 4 + g.bobSeed) * 0.1;
        g.mesh.rotation.y += dt * 2.5;
      }
      if (g.halo) {
        const pulse = 1.0 + Math.sin(this.runTime * 4.8 + g.bobSeed) * 0.14;
        g.halo.scale.setScalar(pulse * (g.kind === 'xp' && g.value >= 40 ? 1.25 : g.kind === 'xp' && g.value >= 14 ? 1.1 : 0.94));
      }

      if (d < 1.15) {
        if (g.kind === 'xp') {
          this.gainXp(g.value);
        } else if (g.kind === 'gold') {
          this.coinsEarned += g.value;
          sound.playCoin();
        } else if (g.kind === 'heal') {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + g.value);
          this.pushDmgNumber(this.playerX, 2.2, this.playerZ, g.value, false, true);
          sound.playSelect();
        } else {
          for (const other of this.gems) other.magnetized = true;
          this.spawnSlashRing(this.playerX, this.playerZ, 0x67e8f9, 0.6, 12, 1.25, 0.42);
          this.spawnBurst(this.playerX, 1.0, this.playerZ, 0x67e8f9, 18, 9);
          this.triggerFlash('#38bdf8', 0.16);
          this.showBanner('Magnet Activated!', 'All gems pulled straight to you', '#38bdf8');
          sound.playMagnet();
        }
        this.entityGroup.remove(g.mesh);
        this.disposeObjectTree(g.mesh);
        this.gems.splice(i, 1);
      }
    }
  }

  private updateChestsAndShrines(dt: number): void {
    if (this.chestCantAffordCd > 0) this.chestCantAffordCd = Math.max(0, this.chestCantAffordCd - dt);
    const chestCost = this.getNextChestCost();

    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      if (!c.opened) {
        const d = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
        c.beam.rotation.y += dt * 1.4;
        const cost = c.free ? 0 : chestCost;
        const canAfford = c.free || this.coinsEarned >= cost;
        (c.beam.material as THREE.MeshBasicMaterial).color.setHex(
          c.free ? 0x4ade80 : canAfford ? 0xfbbf24 : 0xef4444
        );
        if (d < 2.3) {
          if (canAfford) {
            c.opened = true;
            if (!c.free) {
              this.coinsEarned -= cost;
              this.coinsSpent += cost;
              this.chestsOpened += 1;
            }
            this.save.stats.chestsOpened += 1;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
            sound.playChest();
            this.triggerFlash('#fbbf24', 0.22);
            this.spawnBurst(c.x, getTerrainHeightAt(c.x, c.z, this.currentMapId) + 1.0, c.z, 0xfbbf24, 24, 10);
            if (Math.random() < 0.35) {
              this.spawnArtifact(c.x + 1.4, c.z - 0.8, pickRandomArtifact());
            }
            this.showBanner(
              c.free ? 'Free Chest Opened' : 'Chest Opened',
              c.free ? 'Bonus upgrade & +25 HP' : `-${cost}g · Bonus upgrade & +25 HP`,
              c.free ? '#4ade80' : '#fbbf24'
            );
            this.levelUpQueue += 1;
            if (this.phase === 'playing') {
              this.currentChoices = generateUpgradeChoices(
                this.activeWeapons,
                this.stats,
                this.level,
                this.banishedKeys,
                this.currentCharId
              );
              this.phase = 'levelup';
            }
          } else if (this.chestCantAffordCd <= 0) {
            this.chestCantAffordCd = 1.8;
            sound.playError();
            this.showBanner('Locked Chest', `Need ${cost} coins (have ${this.coinsEarned})`, '#f87171');
          }
        }
      } else {
        c.openAnim += dt;
        c.lid.rotation.x = -Math.min(1.6, c.openAnim * 4.5);
        c.beam.visible = false;
        if (c.openAnim > 1.8) {
          this.entityGroup.remove(c.group);
          this.disposeObjectTree(c.group);
          this.chests.splice(i, 1);
        }
      }
    }

    const chargeDuration = 2.6;
    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      if (s.used) continue;
      s.crystal.rotation.y += dt * (2.2 + (s.progress / chargeDuration) * 4.5);
      s.crystal.position.y = 3.15 + Math.sin(this.runTime * 3 + i) * 0.25;
      const d = Math.hypot(this.playerX - s.x, this.playerZ - s.z);
      if (d < 4.2) {
        s.progress = Math.min(chargeDuration, s.progress + dt);
        const ratio = s.progress / chargeDuration;
        s.ring.scale.setScalar(1 + Math.sin(this.runTime * 12) * 0.06);
        s.fillDisc.scale.setScalar(Math.max(0.02, ratio));
        if (s.progress >= chargeDuration) {
          s.used = true;
          this.save.stats.shrinesUsed += 1;
          sound.playEvolution();
          this.spawnBurst(s.x, getTerrainHeightAt(s.x, s.z, this.currentMapId) + 2.2, s.z, 0x7dd3fc, 22, 9);
          this.entityGroup.remove(s.group);
          this.disposeObjectTree(s.group);
          this.shrines.splice(i, 1);
          if (this.tutorialActive && !this.tutorialObjDone) {
            this.tutorialObjDone = true;
            this.advanceTutorial();
          }
          // Open 1-of-3 Charge Shrine stat boost modal!
          this.currentShrineChoices = this.generateShrineChoices();
          this.phase = 'shrine';
        }
      } else {
        s.progress = Math.max(0, s.progress - dt * 0.45);
        s.ring.scale.setScalar(1);
        s.fillDisc.scale.setScalar(Math.max(0.02, s.progress / chargeDuration));
      }
    }
  }

  private spawnArtifact(x: number, z: number, kind: ArtifactId): void {
    const def = ARTIFACTS[kind];
    const { group, core, halo } = buildArtifactModel(kind, def.colorHex);
    group.position.set(x, getTerrainHeightAt(x, z, this.currentMapId), z);
    this.entityGroup.add(group);
    this.artifacts.push({
      id: `art_${this.enemyUid++}`,
      kind,
      group,
      core,
      halo,
      x,
      z,
      bobSeed: Math.random() * Math.PI * 2,
      life: 65,
    });
  }

  private updateArtifacts(dt: number): void {
    const effPickup = Math.max(2.3, this.getEffectivePickupRadius() * 0.42);
    for (let i = this.artifacts.length - 1; i >= 0; i--) {
      const a = this.artifacts[i];
      a.life -= dt;
      a.core.rotation.y += dt * 1.9;
      a.core.position.y = 1.08 + Math.sin(this.runTime * 3.4 + a.bobSeed) * 0.2;
      a.halo.scale.setScalar(1 + Math.sin(this.runTime * 5 + a.bobSeed) * 0.08);

      const d = Math.hypot(this.playerX - a.x, this.playerZ - a.z);
      if (d <= effPickup) {
        this.collectArtifact(a);
        this.entityGroup.remove(a.group);
        this.disposeObjectTree(a.group);
        this.artifacts.splice(i, 1);
        continue;
      }

      if (a.life <= 0) {
        this.entityGroup.remove(a.group);
        this.disposeObjectTree(a.group);
        this.artifacts.splice(i, 1);
      }
    }
  }

  private collectArtifact(a: ArtifactEntity): void {
    const def = ARTIFACTS[a.kind];
    this.spawnBurst(a.x, 1.1, a.z, def.colorHex, 20, 9.5);
    this.spawnSlashRing(a.x, a.z, def.colorHex, 0.5, 6.2, 1.1, 0.36);
    this.triggerFlash(def.color, 0.16);
    this.showBanner(def.name, def.description, def.color);

    if (this.tutorialActive && !this.tutorialObjDone) {
      this.tutorialObjDone = true;
      this.advanceTutorial();
    }

    switch (a.kind) {
      case 'magnet_core':
        for (const g of this.gems) g.magnetized = true;
        sound.playMagnet();
        break;
      case 'elixir_potion': {
        const healAmt = 38;
        const missing = this.stats.maxHp - this.stats.hp;
        const healed = Math.min(missing, healAmt);
        this.stats.hp += healed;
        const overflow = healAmt - healed;
        if (overflow > 0) {
          this.stats.maxShield = Math.max(this.stats.maxShield, 25);
          this.stats.shield = Math.min(this.stats.maxShield, this.stats.shield + overflow);
        }
        this.pushDmgNumber(this.playerX, 2.3, this.playerZ, healAmt, false, true);
        sound.playChest();
        break;
      }
      case 'xp_tome':
        this.gainXp(Math.round(this.xpToNext * 0.4));
        sound.playLevelUp();
        break;
      case 'chrono_hourglass':
        for (const e of this.enemies) {
          e.freezeTimer = Math.max(e.freezeTimer, e.bossId ? 2.2 : 4.5);
        }
        this.spawnSlashRing(this.playerX, this.playerZ, 0x67e8f9, 1.0, 24, 1.25, 0.55);
        sound.playFrost();
        break;
      case 'solar_bomb': {
        const blastR = 22;
        const blastDmg = 90 + this.level * 22;
        this.spawnSlashRing(this.playerX, this.playerZ, 0xf97316, 1.0, blastR, 1.2, 0.55);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
        const targets = this.enemies.filter(
          (e) => e.hp > 0 && Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= blastR
        );
        for (let i = 0; i < targets.length; i++) {
          this.damageEnemy(targets[i], blastDmg, undefined, 9, this.playerX, this.playerZ, true);
        }
        sound.playExplosion();
        break;
      }
      case 'golden_clover':
        this.activeArtifactBuffs.set('golden_clover', def.duration ?? 20);
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          this.spawnGem(this.playerX + Math.cos(ang) * 2.2, this.playerZ + Math.sin(ang) * 2.2, 8, 'gold');
        }
        sound.playCoin();
        break;
      case 'wisdom_crown':
        this.activeArtifactBuffs.set('wisdom_crown', def.duration ?? 14);
        sound.playEvolution();
        break;
      case 'duplicator_prism':
        this.activeArtifactBuffs.set('duplicator_prism', def.duration ?? 11);
        sound.playEvolution();
        break;
      case 'zephyr_boots':
        this.activeArtifactBuffs.set('zephyr_boots', def.duration ?? 14);
        this.spawnSlashRing(this.playerX, this.playerZ, 0x5eead4, 0.5, 5.5, 1.2, 0.35);
        sound.playJump(true);
        break;
      case 'lodestone_ring':
        this.activeArtifactBuffs.set('lodestone_ring', def.duration ?? 18);
        for (const g of this.gems) g.magnetized = true;
        sound.playMagnet();
        break;
    }
  }

  private updateVfx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const ratio = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(p.scale0 * ratio);
      if (p.life <= 0) {
        this.vfxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      const progress = 1 - Math.max(0, s.life / s.maxLife);
      s.mesh.scale.setScalar(1 + progress * (s.expandTo - 1));
      s.mesh.rotation.z += s.spin * dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
      if (s.life <= 0) {
        this.vfxGroup.remove(s.mesh);
        this.disposeObjectTree(s.mesh);
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.life -= dt;
      (l.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, l.life / l.maxLife);
      if (l.life <= 0) {
        this.vfxGroup.remove(l.line);
        this.disposeObjectTree(l.line);
        this.lines.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      const ratio = Math.max(0, b.life / b.maxLife);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.88;
      b.mesh.scale.set(1, ratio, 0.5 + ratio * 0.5);
      if (b.life <= 0) {
        this.vfxGroup.remove(b.mesh);
        this.disposeObjectTree(b.mesh);
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.dmgQueue.length - 1; i >= 0; i--) {
      this.dmgQueue[i].life -= dt;
      if (this.dmgQueue[i].life <= 0) this.dmgQueue.splice(i, 1);
    }
  }

  private emitHud(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projectedDmg: DamageNumberEvent[] = [];

    if (this.phase === 'playing') {
      for (const d of this.dmgQueue) {
        _proj.set(d.wx, d.wy + (0.65 - d.life) * 2.2, d.wz);
        _proj.project(this.camera);
        if (_proj.z > 1) continue;
        projectedDmg.push({
          id: d.id,
          text: d.text,
          x: (_proj.x * 0.5 + 0.5) * w,
          y: (-_proj.y * 0.5 + 0.5) * h,
          crit: d.crit,
          heal: d.heal,
          color: d.color,
        });
      }
    }

    // World-projected floating labels for chests (gold cost), shrines (charge %), and portal
    const worldLabels: WorldLabelEvent[] = [];
    const chestCost = this.getNextChestCost();
    if (this.phase === 'playing') {
      for (const c of this.chests) {
        if (c.opened || c.free) continue;
        const dist = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
        if (dist > 60) continue;
        const gy = getTerrainHeightAt(c.x, c.z, this.currentMapId);
        _proj.set(c.x, gy + 2.75, c.z).project(this.camera);
        if (_proj.z > 1 || _proj.z < -1) continue;
        const affordable = this.coinsEarned >= chestCost;
        worldLabels.push({
          id: c.id,
          kind: 'chest',
          x: (_proj.x * 0.5 + 0.5) * w,
          y: (-_proj.y * 0.5 + 0.5) * h,
          text: `${chestCost}g`,
          affordable,
          color: affordable ? '#fbbf24' : '#f87171',
        });
      }
      for (const s of this.shrines) {
        if (s.used) continue;
        const dist = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
        if (dist > 60) continue;
        const gy = getTerrainHeightAt(s.x, s.z, this.currentMapId);
        _proj.set(s.x, gy + 4.45, s.z).project(this.camera);
        if (_proj.z > 1 || _proj.z < -1) continue;
        const pct = Math.min(1, s.progress / 2.6);
        worldLabels.push({
          id: s.id,
          kind: 'shrine',
          x: (_proj.x * 0.5 + 0.5) * w,
          y: (-_proj.y * 0.5 + 0.5) * h,
          text: pct > 0.01 ? `Charging ${Math.round(pct * 100)}%` : 'Charge Shrine',
          progress: pct,
          color: '#7dd3fc',
        });
      }
      if (this.portal) {
        const gy = getTerrainHeightAt(this.portal.x, this.portal.z, this.currentMapId);
        _proj.set(this.portal.x, gy + 5.75, this.portal.z).project(this.camera);
        if (_proj.z <= 1 && _proj.z >= -1) {
          const nextMap = MAPS[this.portal.nextMapId];
          worldLabels.push({
            id: 'portal',
            kind: 'portal',
            x: (_proj.x * 0.5 + 0.5) * w,
            y: (-_proj.y * 0.5 + 0.5) * h,
            text: `PORTAL`,
            subtext: nextMap.name,
            color: nextMap.accent,
          });
        }
      }
    }

    // Off-screen directional indicators for Chests, Shrines, Artifacts, Portal, and Boss
    const indicators: IndicatorEvent[] = [];
    const addInd = (id: string, kind: IndicatorEvent['kind'], wx: number, wz: number, color: string) => {
      _v1.set(wx - this.playerX, 0, wz - this.playerZ);
      const dist = _v1.length();
      if (dist < 14) return;
      _proj.set(wx, 1.2, wz).project(this.camera);
      if (Math.abs(_proj.x) <= 0.92 && Math.abs(_proj.y) <= 0.88 && _proj.z < 1) return;
      const sx = _proj.x * (_proj.z > 1 ? -1 : 1);
      const sy = _proj.y * (_proj.z > 1 ? -1 : 1);
      indicators.push({ id, kind, angle: Math.atan2(-sy, sx), dist: Math.round(dist), color });
    };
    for (const c of this.chests) if (!c.opened) addInd(c.id, 'chest', c.x, c.z, '#fbbf24');
    for (const s of this.shrines) if (!s.used) addInd(s.id, 'shrine', s.x, s.z, '#38bdf8');
    for (const a of this.artifacts) addInd(a.id, 'artifact', a.x, a.z, ARTIFACTS[a.kind].color);
    if (this.portal) addInd('portal', 'portal', this.portal.x, this.portal.z, MAPS[this.portal.nextMapId].accent);
    const boss = this.enemies.find((e) => Boolean(e.bossId));
    if (boss && boss.bossId) addInd('boss', 'boss', boss.x, boss.z, '#f43f5e');

    this.onHud({
      phase: this.phase,
      hp: Math.ceil(this.stats.hp),
      maxHp: this.stats.maxHp,
      shield: Math.floor(this.stats.shield),
      maxShield: this.stats.maxShield,
      xp: Math.floor(this.xp),
      xpToNext: this.xpToNext,
      level: this.level,
      stage: this.stage,
      nextChestCost: chestCost,
      finalSwarm: this.finalSwarmActive
        ? {
            active: true,
            tier: Math.floor(this.finalSwarmTime / 60) + 1,
            elapsed: this.finalSwarmTime,
            nextMapName: this.portal ? MAPS[this.portal.nextMapId].name : this.getNextMapDef().name,
          }
        : null,
      timer: this.runTime,
      targetTime: this.targetTime,
      kills: this.kills,
      coinsEarned: this.coinsEarned,
      dashReadyRatio:
        this.stats.dashCooldown > 0
          ? 1 - Math.min(1, this.dashCooldownTimer / this.stats.dashCooldown)
          : 1,
      weapons: this.activeWeapons.map((aw) => ({
        id: aw.id,
        name: aw.evolved ? EVOLUTIONS[aw.evolved].name : WEAPONS[aw.id].name,
        color: aw.evolved ? EVOLUTIONS[aw.evolved].color : WEAPONS[aw.id].color,
        level: aw.level,
        evolved: aw.evolved,
        cooldownRatio: aw.maxCooldown > 0 ? Math.max(0, Math.min(1, aw.cooldown / aw.maxCooldown)) : 0,
      })),
      boss: boss && boss.bossId
        ? {
            name: BOSSES[boss.bossId].name,
            title: BOSSES[boss.bossId].title,
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            phase: boss.phase,
          }
        : null,
      banner: this.banner
        ? {
            id: this.banner.id,
            title: this.banner.title,
            subtitle: this.banner.subtitle,
            accent: this.banner.accent,
          }
        : null,
      activeBuff: this.activeBuff
        ? { label: this.activeBuff.label, remaining: Math.ceil(this.activeBuff.remaining) }
        : null,
      levelUpChoices: this.currentChoices,
      levelUpQueue: this.levelUpQueue,
      shrineChoices: this.currentShrineChoices,
      rerollsLeft: this.rerollsLeft,
      banishesLeft: this.banishesLeft,
      activeSynergies: this.activeSynergies,
      activeArtifacts: Array.from(this.activeArtifactBuffs.entries()).map(([id, remaining]) => {
        const def = ARTIFACTS[id];
        return {
          id,
          label: def.shortLabel,
          color: def.color,
          remaining: Math.ceil(remaining),
          duration: def.duration ?? 15,
        };
      }),
      overdriveCharge: this.overdriveCharge,
      overdriveActive: this.overdriveTimer > 0 ? Math.ceil(this.overdriveTimer) : 0,
      tutorial: this.getTutorialHud(),
      damageNumbers: projectedDmg,
      worldLabels,
      indicators,
      muted: sound.isMuted(),
      enemyCount: this.enemies.length,
      killStreak: this.killStreak,
      flash: this.flash ? { id: this.flash.id, color: this.flash.color } : null,
      minimap:
        this.phase === 'playing' || this.phase === 'paused' || this.phase === 'levelup' || this.phase === 'shrine'
          ? (() => {
              const dots: Array<{ x: number; z: number; kind: 'normal' | 'elite' | 'boss' }> = [];
              let normalCount = 0;
              for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (e.bossId) {
                  dots.push({ x: e.x, z: e.z, kind: 'boss' });
                } else if (e.type === 'elite' || e.type === 'miniboss') {
                  dots.push({ x: e.x, z: e.z, kind: 'elite' });
                } else if (normalCount < 130) {
                  normalCount++;
                  dots.push({ x: e.x, z: e.z, kind: 'normal' });
                }
              }
              return {
                mapId: this.currentMapId,
                accent: MAPS[this.currentMapId].accent,
                playerX: this.playerX,
                playerZ: this.playerZ,
                playerRotY: this.playerRotY,
                enemies: dots,
                chests: this.chests.filter((c) => !c.opened).map((c) => ({ x: c.x, z: c.z })),
                shrines: this.shrines.filter((s) => !s.used).map((s) => ({ x: s.x, z: s.z })),
                artifacts: this.artifacts.map((a) => ({ x: a.x, z: a.z, color: ARTIFACTS[a.kind].color })),
                portal: this.portal ? { x: this.portal.x, z: this.portal.z } : null,
              };
            })()
          : null,
      runSummary: this.runSummary,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('crazygames-sdk-ready', this.handleCrazyGamesSdkReady);
    window.removeEventListener('resize', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    const dom = this.renderer.domElement;
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    for (let i = 0; i < this.normalBindings.length; i++) {
      this.normalBindings[i].normalMap.dispose();
    }
    this.normalBindings = [];
    disposeArsenalEffects(this);
    disposeExpansion();
    this.disposeObjectTree(this.worldGroup);
    this.disposeObjectTree(this.entityGroup);
    this.disposeObjectTree(this.vfxGroup);
    if (this.playerRig) this.disposeObjectTree(this.playerRig.group);
    if (this.dashRing) this.disposeObjectTree(this.dashRing);
    if (this.collectRing) this.disposeObjectTree(this.collectRing);
    for (const mat of this.particleMatCache.values()) mat.dispose();
    this.particleMatCache.clear();
    this.composer?.dispose();
    this.composerRT?.dispose();
    this.enemyShadowInst.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
    this.gemGeo.dispose();
    this.gemCoreGeo.dispose();
    this.gemHaloGeo.dispose();
    this.gemBeamGeo.dispose();
    this.coinGeo.dispose();
    this.particleGeo.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.projGeoSphere.dispose();
    this.projGeoDagger.dispose();
    this.projGeoBoomerang.dispose();
    this.orbGeo.dispose();
    this.shadowTex.dispose();
  }
}

// Keep unused imports clean
export { _v2 };
