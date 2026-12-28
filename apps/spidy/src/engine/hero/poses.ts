import type {Vec3} from '@/engine/lib/math';

/* poses in hero space: x left, y up, z forward; feet are ankles, hands are wrists */
export interface Pose {
  /** where the hips are, and how hips, spine, chest and head are turned, in degrees */ hips: Vec3;
  hr: Vec3;
  sp: Vec3;
  ch: Vec3;
  hd: Vec3;
  /** hands, and which way the elbows point */ lh: Vec3;
  le: Vec3;
  rh: Vec3;
  re: Vec3;
  /** feet, which way the knees point, and pitch and turn of each foot */ lf: Vec3;
  lk: Vec3;
  lfp: [number, number];
  rf: Vec3;
  rk: Vec3;
  rfp: [number, number];
  /** 1: that hand is closed round a thread */ webL: number;
  webR: number;
  /** holding a thread that runs up and down in front of him: right fist and both soles, left fist */ clasp: number;
  claspL: number;
  /** the sole is pressed flat on a web behind him; the turn of that foot then says how far the toes point out from
      straight down */
  soleL: number;
  soleR: number;
  /** palms pressed together, fingers up */ palms: number;
}
// prettier-ignore
export const REST_POSE: Pose={hips:[0,1.035,0],hr:[0,0,0],sp:[0,0,0],ch:[0,0,0],hd:[0,0,0],
  lh:[.36,.88,.04],le:[.4,0,-1],rh:[-.36,.9,.05],re:[-.4,0,-1],
  lf:[.15,.085,.02],lk:[.18,0,1],lfp:[0,12],rf:[-.15,.085,-.02],rk:[-.18,0,1],rfp:[0,-12],
  webL:0,webR:0,
  /* holding a thread that runs up and down in front of him: right fist and both soles, left fist */
  clasp:0,claspL:0,soleL:0,soleR:0,palms:0};
const P = (o: Partial<Pose>): Pose => ({...REST_POSE, ...o});
// prettier-ignore
export const POSES={
  /* ---- flight, written for a right-hand hold ---- */
  coil:P({hips:[0,.62,-.12],hr:[26,0,0],sp:[14,0,0],ch:[8,0,0],hd:[-34,0,0],lh:[.42,.72,-.42],le:[.6,.2,-1],rh:[-.42,.72,-.42],re:[-.6,.2,-1],
    lf:[.17,.085,.08],lk:[.3,0,1],rf:[-.17,.085,-.12],rk:[-.3,0,1]}),
  leap:P({hr:[4,0,0],sp:[-6,0,0],ch:[-10,0,0],hd:[-14,0,0],lh:[.52,1.16,-.3],le:[.3,-.5,-1],rh:[-.3,2.02,.22],re:[-1,0,-.2],
    lf:[.1,.1,-.2],lk:[.1,0,1],lfp:[60,4],rf:[-.13,.5,.02],rk:[-.15,0,1],rfp:[48,-6]}),
  trail:P({hr:[8,10,0],sp:[-8,4,0],ch:[-12,8,0],hd:[-12,-10,0],lh:[.7,1.24,-.34],le:[.4,-.4,-1],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.12,.12,-.44],lk:[.15,0,1],lfp:[70,6],rf:[-.2,.56,-.12],rk:[-.5,.3,1],rfp:[66,-14]}),
  low:P({hr:[4,8,0],sp:[14,4,0],ch:[4,6,0],hd:[-12,-8,0],lh:[.62,.96,.16],le:[.7,-.2,-1],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.16,.42,.1],lk:[.35,.4,1],lfp:[44,10],rf:[-.18,.56,.16],rk:[-.4,.4,1],rfp:[48,-12]}),
  kick:P({hr:[-24,-4,0],sp:[14,2,0],ch:[10,6,0],hd:[8,-6,0],lh:[.66,1.3,.4],le:[.8,-.5,-.4],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.1,.52,.82],lk:[.15,1,.4],lfp:[24,4],rf:[-.16,.74,.42],rk:[-.4,1,.6],rfp:[30,-10]}),
  tuck:P({hr:[10,0,0],sp:[28,0,0],ch:[22,0,0],hd:[24,0,0],lh:[.17,.74,.4],le:[1,-.1,-.3],rh:[-.17,.74,.4],re:[-1,-.1,-.3],
    lf:[.11,.62,.14],lk:[.2,1,1],lfp:[50,4],rf:[-.11,.66,.16],rk:[-.2,1,1],rfp:[50,-4]}),
  sprawl:P({hr:[8,-12,0],sp:[-12,0,0],ch:[-16,8,0],hd:[-20,4,0],lh:[.72,1.76,.12],le:[.2,-.4,-1],rh:[-.7,1.22,-.2],re:[-.2,-.4,-1],
    lf:[.4,.4,-.4],lk:[.9,.1,.8],lfp:[74,24],rf:[-.34,.6,.2],rk:[-.8,.5,1],rfp:[50,-22]}),
  drop:P({hips:[0,1.035,0],hr:[10,0,0],sp:[10,0,0],ch:[0,0,0],hd:[2,0,0],lh:[.64,1.74,.06],le:[.3,-.4,-1],rh:[-.66,1.42,-.08],re:[-.3,-.4,-1],
    lf:[.3,.38,.24],lk:[.7,.4,1],lfp:[20,20],rf:[-.32,.3,-.02],rk:[-.7,.2,1],rfp:[34,-20]}),
  land:P({hips:[.05,.4,-.12],hr:[34,14,-4],sp:[16,0,0],ch:[8,-8,0],hd:[-52,-6,0],lh:[.02,.13,.56],le:[1,.1,-.6],rh:[-.66,1.12,-.5],re:[-.4,.2,-1],
    lf:[.3,.085,.12],lk:[.7,.5,1],lfp:[0,30],rf:[-.74,.1,-.2],rk:[-.5,.6,.8],rfp:[12,-50]}),
  /* the catch: line goes tight, chest pulled open, legs still behind */
  catch:P({hr:[16,6,0],sp:[-10,4,0],ch:[-15,12,0],hd:[-16,-8,0],lh:[.56,1.6,.36],le:[.6,-1,-.4],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.13,.12,-.52],lk:[.15,0,1],lfp:[72,6],rf:[-.18,.36,-.42],rk:[-.35,.1,1],rfp:[70,-12]}),
  /* letting go: thrown forward with the chest open, the free hand sweeping down and back */
  fling:P({hr:[-16,-6,0],sp:[-4,-4,0],ch:[-14,-8,0],hd:[-2,8,0],lh:[.72,1.66,.02],le:[.3,-.5,-1],rh:[-.66,1.22,-.28],re:[-.3,-.2,-1],
    lf:[.14,.26,.5],lk:[.2,.8,.6],lfp:[42,6],rf:[-.2,.62,.3],rk:[-.45,.9,.8],rfp:[40,-12]}),
  /* last moment before the ground: legs reach down, arms float up */
  touch:P({hips:[0,1.02,-.02],hr:[14,4,0],sp:[12,0,0],ch:[4,-4,0],hd:[-6,0,0],lh:[.6,1.64,.12],le:[.3,-.3,-1],rh:[-.66,1.42,-.1],re:[-.3,-.3,-1],
    lf:[.27,.12,.16],lk:[.6,.3,1],lfp:[14,22],rf:[-.36,.17,-.12],rk:[-.6,.3,1],rfp:[24,-28]}),
  /* head down on his own line: it runs between his soles and through his fist, knees out, the left arm hanging loose */
  bat:P({hips:[0,1,0],hr:[-5,0,0],sp:[4,-4,0],ch:[6,-8,0],hd:[4,-4,0],lh:[.36,1.93,.16],le:[1,.1,-.5],rh:[-.07,.99,.23],re:[-1,.1,-.2],
    lf:[.08,.4,.2],lk:[1,.1,.3],lfp:[30,20],rf:[-.08,.52,.2],rk:[-1,.1,.3],rfp:[30,-20],webR:1,clasp:1}),
  /* stuck to a web behind him like a spider: fists and soles on its threads, knees and elbows out. His hips hang off it
     and his shoulders lean back to it, or his hands would not get there */
  cling:P({hips:[.02,.95,.13],hr:[-8,-4,-3],sp:[-2,2,2],ch:[-2,-3,2],hd:[6,8,3],lh:[.58,1.64,-.08],le:[1,-.7,.3],rh:[-.72,1.24,-.08],re:[-.6,-1,.4],
    lf:[.6,.6,-.09],lk:[.9,.5,1],lfp:[66,50],rf:[-.5,.3,-.09],rk:[-.9,.3,1],rfp:[72,-45],webL:1,webR:1,soleL:1,soleR:1}),
  clingB:P({hips:[-.03,.91,.17],hr:[-6,3,3],sp:[0,-2,-2],ch:[-2,3,-3],hd:[-2,-14,-5],lh:[.58,1.64,-.08],le:[1,-.7,.3],rh:[-.72,1.24,-.08],re:[-.6,-1,.4],
    lf:[.6,.6,-.09],lk:[.9,.5,1],lfp:[66,50],rf:[-.5,.3,-.09],rk:[-.9,.3,1],rfp:[72,-45],webL:1,webR:1,soleL:1,soleR:1}),
  /* second resting poses he drifts into and out of */
  perchB:P({hips:[.05,.46,-.16],hr:[24,10,3],sp:[18,2,0],ch:[10,6,-2],hd:[-46,-14,3],lh:[.32,.45,.46],le:[1,0,0],rh:[-.1,.13,.4],re:[-1,.4,-.2],
    lf:[.3,.085,.1],lk:[.9,.6,.9],lfp:[0,34],rf:[-.32,.085,.02],rk:[-.9,.6,.9],rfp:[0,-38]}),
  sitB:P({hips:[.02,.13,-.09],hr:[-14,-4,-2],sp:[4,-2,0],ch:[2,6,2],hd:[4,-12,-4],lh:[.44,.05,-.16],le:[.6,.2,-1],rh:[-.44,.05,-.18],re:[-.6,.2,-1],
    lf:[.15,-.42,.36],lk:[.12,.6,1],lfp:[14,8],rf:[-.2,.075,.36],rk:[-.25,1,.35],rfp:[0,-14]}),
  lookoutB:P({hips:[.03,.55,-.08],hr:[2,-6,1],sp:[4,-4,0],ch:[0,-8,0],hd:[-4,-16,2],lh:[.2,.66,.42],le:[.6,-.6,-.5],rh:[-.32,.55,.12],re:[-.4,-.1,-1],
    lf:[.18,.085,.32],lk:[.2,1,.8],lfp:[0,12],rf:[-.18,.1,-.42],rk:[-.12,-.7,1],rfp:[58,-6]}),
  hangOpenB:P({hr:[2,-10,-2],sp:[-2,2,0],ch:[-4,6,0],hd:[-2,-10,0],lh:[.5,.92,.1],le:[.8,.1,-1],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.12,.16,.02],lk:[.2,0,1],lfp:[58,8],rf:[-.16,.5,.2],rk:[-.35,.4,1],rfp:[46,-12]}),
  hangReachB:P({hr:[8,14,2],sp:[-2,-4,0],ch:[-2,-6,0],hd:[-2,2,4],lh:[.34,1.18,.5],le:[.9,-.3,-.5],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.14,.36,.06],lk:[.25,.2,1],lfp:[54,8],rf:[-.12,.16,-.08],rk:[-.18,0,1],rfp:[60,-8]}),
  ledgeB:P({hips:[.02,.47,-.16],hr:[14,-2,2],sp:[14,2,0],ch:[8,4,0],hd:[-30,-14,4],lh:[.26,.46,.46],le:[1,-.1,-.2],rh:[-.36,.13,.2],re:[-1,.3,-.5],
    lf:[.2,.085,.26],lk:[.45,1,.8],lfp:[0,20],rf:[-.34,.13,-.26],rk:[-.9,.15,1],rfp:[36,-30]}),
  /* arms wrapped for a corkscrew */
  twist:P({hr:[0,0,0],sp:[-6,0,0],ch:[-8,0,0],hd:[-6,0,0],lh:[-.02,1.38,.3],le:[1,-.4,.2],rh:[.02,1.3,.34],re:[-1,-.4,.2],
    lf:[.06,.1,-.1],lk:[.1,0,1],lfp:[62,2],rf:[-.08,.34,-.12],rk:[-.15,0,1],rfp:[66,-4]}),
  /* low squat on an edge, fingertips down, weight forward */
  perch:P({hips:[0,.42,-.2],hr:[30,-6,0],sp:[20,0,0],ch:[12,0,0],hd:[-56,6,0],lh:[.1,.13,.42],le:[1,.4,-.2],rh:[-.28,.42,.46],re:[-1,0,0],
    lf:[.3,.085,.1],lk:[.9,.6,.9],lfp:[0,34],rf:[-.32,.085,.02],rk:[-.9,.6,.9],rfp:[0,-38]}),
  /* sitting low on a ledge, one knee up, arm resting on it */
  ledge:P({hips:[-.02,.44,-.18],hr:[20,8,0],sp:[16,-4,0],ch:[8,-8,0],hd:[-34,10,0],lh:[.34,.46,.47],le:[1,-.1,-.2],rh:[-.3,.12,.26],re:[-1,.3,-.4],
    lf:[.2,.085,.26],lk:[.45,1,.8],lfp:[0,20],rf:[-.34,.13,-.26],rk:[-.9,.15,1],rfp:[36,-30]}),
  /* second landing: wide and flat, both hands down, one leg swept back */
  landB:P({hips:[0,.44,-.2],hr:[42,-12,4],sp:[14,0,0],ch:[6,0,0],hd:[-58,8,0],lh:[.36,.13,.36],le:[1,.5,-.3],rh:[-.24,.13,.46],re:[-1,.5,-.3],
    lf:[.36,.085,-.02],lk:[.9,.5,.9],lfp:[0,38],rf:[-.42,.12,-.62],rk:[-.6,.1,.8],rfp:[42,-24]}),
  /* down on one knee, hand up against the glare, reading the skyline */
  lookout:P({hips:[0,.52,-.06],hr:[6,4,0],sp:[8,2,0],ch:[4,4,0],hd:[-10,8,0],lh:[.2,.66,.42],le:[.6,-.6,-.5],rh:[-.1,1.36,.38],re:[-1,-.1,.1],
    lf:[.18,.085,.32],lk:[.2,1,.8],lfp:[0,12],rf:[-.18,.1,-.42],rk:[-.12,-.7,1],rfp:[58,-6]}),
  /* ---- the task board: he stands side-on, the board to his right ---- */
  /* relaxed and ready, eyes on the board: hands low in front, elbows hanging */
  ready:P({hips:[0,.84,-.02],hr:[6,-10,0],sp:[4,-6,0],ch:[4,-8,0],hd:[-6,-26,0],lh:[.27,.98,.32],le:[.35,-1,-.6],rh:[-.33,1.06,.36],re:[-.35,-1,-.5],
    lf:[.3,.085,-.08],lk:[.5,.1,1],lfp:[0,36],rf:[-.3,.085,.16],rk:[-.4,.3,1],rfp:[0,-30]}),
  /* lunge toward the board, right arm straight at the card */
  haul:P({hips:[-.1,.72,.04],hr:[10,-20,-2],sp:[6,-10,0],ch:[4,-14,-4],hd:[-8,-16,4],lh:[.38,.9,.14],le:[.35,-.8,-.8],rh:[-.8,1.2,.1],re:[-.3,-1,-.3],
    lf:[.46,.085,-.18],lk:[.6,.1,1],lfp:[0,46],rf:[-.42,.085,.22],rk:[-.6,.4,1],rfp:[0,-46],webR:1}),
  /* line tight: sits back against it, front leg braced, left hand coming up to the line */
  strain:P({hips:[.16,.6,-.1],hr:[-4,-10,10],sp:[-4,-4,6],ch:[-6,-6,8],hd:[2,-30,-8],lh:[-.2,1.16,.34],le:[.6,-.6,-.4],rh:[-.6,1.2,.3],re:[-.4,-1,-.3],
    lf:[.46,.085,-.18],lk:[.7,.2,1],lfp:[0,46],rf:[-.42,.085,.22],rk:[-.3,.8,.8],rfp:[0,-46],webL:1,webR:1}),
  /* the rip: chest whips away from the board, right fist past the hip, weight on the back leg */
  yank:P({hips:[.26,.66,-.12],hr:[-6,22,8],sp:[-8,16,4],ch:[-10,22,6],hd:[4,-62,-6],lh:[.5,1.0,.34],le:[.5,-1,-.5],rh:[.06,1.0,.36],re:[-.5,-1,-.2],
    lf:[.46,.085,-.18],lk:[.8,.2,.9],lfp:[0,50],rf:[-.38,.16,.2],rk:[-.4,.6,1],rfp:[20,-40],webR:1}),
  /* left hand up in front to meet the card */
  grab:P({hips:[.06,.78,-.04],hr:[-2,-6,2],sp:[-4,-8,0],ch:[-6,-14,0],hd:[-10,-20,0],lh:[.06,1.62,.56],le:[.8,-.6,-.1],rh:[-.3,.94,.3],re:[-.35,-1,-.6],
    lf:[.42,.085,-.18],lk:[.6,.1,1],lfp:[0,44],rf:[-.34,.085,.2],rk:[-.4,.4,1],rfp:[0,-36]}),
  /* takes the weight of it */
  absorb:P({hips:[.12,.66,-.08],hr:[6,2,2],sp:[6,2,0],ch:[6,4,0],hd:[2,4,0],lh:[.34,1.08,.44],le:[.6,-1,-.4],rh:[-.32,.9,.26],re:[-.35,-1,-.6],
    lf:[.42,.085,-.18],lk:[.7,.1,1],lfp:[0,44],rf:[-.34,.085,.2],rk:[-.4,.5,1],rfp:[0,-36]}),
  /* swings it low past his ribs on the way back */
  carry:P({hips:[.17,.67,-.1],hr:[4,14,3],sp:[2,10,1],ch:[2,14,2],hd:[0,-30,0],lh:[.54,.96,.2],le:[.5,-.7,-.8],rh:[-.36,1.08,.38],re:[-.4,-1,-.4],
    lf:[.42,.085,-.2],lk:[.75,.1,.9],lfp:[0,52],rf:[-.32,.12,.23],rk:[-.4,.7,1],rfp:[6,-33]}),
  /* wind-up: card drawn back past the shoulder, right hand sighting the column */
  wind:P({hips:[.2,.74,-.14],hr:[-2,26,4],sp:[-4,18,2],ch:[-6,24,4],hd:[-4,-66,-4],lh:[.66,1.52,-.26],le:[.7,-.6,-.9],rh:[-.42,1.34,.46],re:[-.7,-.7,-.2],
    lf:[.42,.085,-.24],lk:[.8,.1,.8],lfp:[0,60],rf:[-.3,.24,.26],rk:[-.4,.9,1],rfp:[10,-30]}),
  /* release: steps in, left arm out at the column, back heel up */
  toss:P({hips:[-.14,.76,.16],hr:[12,-26,-4],sp:[8,-18,-2],ch:[8,-24,-4],hd:[-10,12,2],lh:[-.3,1.3,1.02],le:[.5,-1,0],rh:[-.4,.86,.0],re:[-.3,-.5,-1],
    lf:[.34,.14,-.36],lk:[.4,.1,1],lfp:[34,20],rf:[-.34,.085,.4],rk:[-.4,.5,1],rfp:[0,-24]}),
  /* hanging open, one knee drawn up */
  hangOpen:P({hr:[4,8,2],sp:[-2,-4,0],ch:[-4,-6,0],hd:[-4,4,0],lh:[.6,1.0,.26],le:[.7,.1,-1],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.18,.58,.26],lk:[.45,.6,1],lfp:[44,12],rf:[-.1,.12,-.1],rk:[-.15,0,1],rfp:[60,-6]}),
  /* sitting on a beam: one leg dangling, one knee up with an arm resting on it */
  sit:P({hips:[0,.13,-.06],hr:[-6,4,0],sp:[8,-2,0],ch:[6,-6,0],hd:[-6,6,0],lh:[.42,.05,-.1],le:[.6,.2,-1],rh:[-.16,.42,.43],re:[-1,-.1,0],
    lf:[.15,-.42,.4],lk:[.12,.6,1],lfp:[14,8],rf:[-.2,.075,.36],rk:[-.25,1,.35],rfp:[0,-14]}),
  /* hanging from one thread, the other hand free */
  hangReach:P({hr:[6,10,0],sp:[-2,-6,0],ch:[-4,-10,0],hd:[-8,6,0],lh:[.26,1.36,.62],le:[.8,-.6,-.2],rh:[-.2,2.1,.08],re:[-1,0,.2],
    lf:[.12,.14,-.06],lk:[.15,0,1],lfp:[52,6],rf:[-.12,.44,.04],rk:[-.25,0,1],rfp:[56,-10]}),
  /* rooftop hero stance, one fist raised in a friendly hello */
  stand:P({hips:[.02,1.02,0],hr:[0,6,-2],sp:[-2,0,2],ch:[-5,-8,1],hd:[4,6,0],
    lh:[.44,.94,.06],le:[1,0,-.6],rh:[-.44,1.66,.3],re:[-.6,-1,-.1],
    lf:[.23,.085,.06],lk:[.3,0,1],lfp:[0,24],rf:[-.2,.085,-.07],rk:[-.25,0,1],rfp:[0,-20]}),
  /* three-point crouch on a water tower, one hand firing a web */
  crouch:P({hips:[0,.53,-.08],hr:[16,8,0],sp:[18,-4,0],ch:[10,-10,0],hd:[-35,2,0],
    lh:[.2,.15,.44],le:[1,-.1,-.6],rh:[-.68,.72,-.3],re:[-.3,.3,-1],
    lf:[.3,.085,.26],lk:[.55,.2,1],lfp:[0,24],rf:[-.24,.14,-.52],rk:[-.45,-.25,1],rfp:[52,-14],webR:1}),
  /* leaping off the ledge, wrist firing upward */
  launch:P({hips:[0,1.08,0],hr:[-2,-10,3],sp:[-6,0,0],ch:[-10,-12,4],hd:[-18,8,0],
    lh:[.42,.82,-.14],le:[.6,0,-1],rh:[-.3,2.12,.14],re:[-1,0,-.3],
    lf:[.1,.1,-.08],lk:[.1,0,1],lfp:[42,6],rf:[-.17,.5,-.12],rk:[-.2,.1,1],rfp:[55,-8],webR:1}),
  /* riding a web: one arm high, knees tucked */
  glide:P({hips:[0,.9,-.02],hr:[14,-22,0],sp:[9,6,0],ch:[6,10,0],hd:[-22,12,0],
    lh:[.62,1.02,.26],le:[.4,-.6,-.8],rh:[-.22,2.02,.16],re:[-1,.4,-.3],
    lf:[.18,.16,.4],lk:[.25,.25,1],lfp:[-10,8],rf:[-.24,.27,-.46],rk:[-.5,0,1],rfp:[34,-42],webR:1}),
  bankL:P({hips:[.08,.88,0],hr:[12,-14,-16],sp:[6,4,-6],ch:[4,8,-6],hd:[-16,16,12],
    lh:[.72,.98,.22],le:[.2,-1,-.6],rh:[-.24,2.05,-.12],re:[-.4,-.2,-1],
    lf:[.3,.22,.3],lk:[.4,.1,1],lfp:[-6,12],rf:[-.16,.2,-.42],rk:[-.4,0,1],rfp:[24,-34],webR:1}),
  bankR:P({hips:[-.08,.88,0],hr:[12,10,16],sp:[6,-4,6],ch:[4,-8,6],hd:[-16,-16,-12],
    lh:[.24,2.05,-.12],le:[.4,-.2,-1],rh:[-.7,.98,.24],re:[-.2,-1,-.6],
    lf:[.16,.2,-.42],lk:[.4,0,1],lfp:[24,34],rf:[-.3,.22,.3],rk:[-.4,0,1],rfp:[-6,-12],webL:1}),
  /* perched, both hands ready */
  brace:P({hips:[0,.82,-.1],hr:[9,-24,0],sp:[8,8,0],ch:[5,14,0],hd:[-10,8,0],
    lh:[.42,1.24,.4],le:[1,-.8,0],rh:[-.42,1.3,.4],re:[-1,-.8,-.2],
    lf:[.22,.085,.34],lk:[.3,0,1],lfp:[0,6],rf:[-.3,.085,-.44],rk:[-.7,0,1],rfp:[0,-52],webL:1,webR:1}),
  /* held between two taut threads */
  pull:P({hips:[0,1.02,0],hr:[-5,0,0],sp:[-7,0,0],ch:[-11,0,0],hd:[-6,0,0],
    lh:[.82,1.62,.12],le:[.2,-1,-.3],rh:[-.82,1.62,.12],re:[-.2,-1,-.3],
    lf:[.24,.14,.06],lk:[.4,0,1],lfp:[30,16],rf:[-.22,.34,-.2],rk:[-.35,0,1],rfp:[46,-16],webL:1,webR:1}),
  /* snagging a web just out of reach */
  reach:P({hips:[0,.96,0],hr:[20,18,-6],sp:[5,-8,0],ch:[0,-20,-4],hd:[-24,4,0],
    lh:[.3,1.66,.66],le:[.8,-.6,0],rh:[-.56,.98,-.46],re:[-.4,.4,-1],
    lf:[.13,.36,.3],lk:[.2,.6,1],lfp:[14,4],rf:[-.2,.26,-.62],rk:[-.3,0,1],rfp:[52,-14],webL:1}),
  /* hanging at ease while the powers circle */
  hover:P({hips:[0,1.04,0],hr:[0,-6,0],sp:[-3,0,0],ch:[-6,0,0],hd:[2,4,0],
    lh:[.58,1.12,.24],le:[.6,-.4,-1],rh:[-.3,1.86,.2],re:[-1,-.2,-.8],
    lf:[.11,.2,0],lk:[.15,0,1],lfp:[34,8],rf:[-.15,.44,-.14],rk:[-.3,0,1],rfp:[48,-10],webR:1}),
  /* one web up, stirring the whirlwind */
  gather:P({hips:[0,1,0],hr:[-4,0,0],sp:[-6,0,0],ch:[-9,0,0],hd:[-12,4,0],
    lh:[.72,1.2,.3],le:[.2,-1,-.3],rh:[-.34,2.1,.2],re:[-1,0,-.2],
    lf:[.24,.085,.1],lk:[.4,0,1],lfp:[0,20],rf:[-.22,.085,-.12],rk:[-.35,0,1],rfp:[0,-20],webR:1}),
  /* firing a web with the left arm: low split stance, chest behind the shot, right arm back for balance */
  shoot:P({hips:[0,.72,-.05],hr:[8,8,0],sp:[6,8,0],ch:[0,10,0],hd:[-10,10,0],lh:[.4,1.34,.5],le:[.6,-.7,-.4],rh:[-.52,.9,-.3],re:[-.6,.2,-1],
    lf:[.24,.085,.34],lk:[.4,.1,1],lfp:[0,16],rf:[-.26,.11,-.36],rk:[-.6,.1,1],rfp:[20,-38],webL:1}),
  /* the same on a beam, feet close together */
  shootNarrow:P({hips:[0,.62,-.05],hr:[14,8,0],sp:[8,8,0],ch:[2,10,0],hd:[-18,10,0],lh:[.4,1.24,.5],le:[.6,-.7,-.4],rh:[-.56,.86,-.24],re:[-.6,.2,-1],
    lf:[.1,.085,.12],lk:[.5,.1,1],lfp:[0,16],rf:[-.1,.11,-.12],rk:[-.6,.1,1],rfp:[20,-24],webL:1}),
  /* the thread pulled tight between his two fists, one high, one low, a bangle spinning on it */
  string:P({hips:[.03,1.0,-.01],hr:[0,10,-3],sp:[-3,-2,2],ch:[-5,-6,3],hd:[8,8,-5],
    lh:[.58,1.08,.34],le:[.8,-.5,-.6],rh:[-.6,1.5,.3],re:[-.7,-.8,-.5],
    lf:[.24,.085,.1],lk:[.35,0,1],lfp:[0,22],rf:[-.22,.085,-.09],rk:[-.3,0,1],rfp:[0,-26],webL:1,webR:1}),
  /* open wave */
  salute:P({hips:[0,1.025,0],hr:[0,-4,0],sp:[-3,0,0],ch:[-6,4,0],hd:[-3,-4,0],
    lh:[.5,.93,.18],le:[1,0,-.6],rh:[-.56,1.92,.28],re:[-1,-.1,.1],
    lf:[.18,.085,.02],lk:[.2,0,1],lfp:[0,16],rf:[-.18,.085,-.02],rk:[-.2,0,1],rfp:[0,-16]}),
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;
