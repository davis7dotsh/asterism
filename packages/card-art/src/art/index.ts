import { choirOfLamps } from "./choir-of-lamps.ts";
import { moonwell } from "./moonwell.ts";
import { unmaking } from "./unmaking.ts";
import { pilgrimsRoad } from "./pilgrims-road.ts";
import { sealedVault } from "./sealed-vault.ts";
import { hollowCrown } from "./hollow-crown.ts";
import { cometUnbound } from "./comet-unbound.ts";
import { ninefoldGate } from "./ninefold-gate.ts";
import { sleeperBeneath } from "./sleeper-beneath.ts";
import { mirrorSaint } from "./mirror-saint.ts";
import { boneOracle } from "./bone-oracle.ts";
import { thousandEyes } from "./thousand-eyes.ts";
import { tidemother } from "./tidemother.ts";
import { saltSaint } from "./salt-saint.ts";
import { paleLantern } from "./pale-lantern.ts";
import { ashfall } from "./ashfall.ts";
import { hedgeCharm } from "./hedge-charm.ts";
import { chalkSigil } from "./chalk-sigil.ts";
import { weathervane } from "./weathervane.ts";
import { dawnbell } from "./dawnbell.ts";
import { mirrorglass } from "./mirrorglass.ts";
import { nettle } from "./nettle.ts";
import { lodestone } from "./lodestone.ts";
import { astrolabe } from "./astrolabe.ts";
import { dowsingRod } from "./dowsing-rod.ts";
import { shroud } from "./shroud.ts";
import { threshold } from "./threshold.ts";
import { tidecall } from "./tidecall.ts";
import { undertow } from "./undertow.ts";
import { grandOrrery } from "./grand-orrery.ts";
import { surveyChain } from "./survey-chain.ts";
import { saltline } from "./saltline.ts";
import { wildfire } from "./wildfire.ts";
import { farLantern } from "./far-lantern.ts";
import { cairn } from "./cairn.ts";
import { plumbLine } from "./plumb-line.ts";
import { cornerstone } from "./cornerstone.ts";
import { cartographer } from "./cartographer.ts";
import { longWatch } from "./long-watch.ts";
import { buriedRoad } from "./buried-road.ts";
import { cornerKeeper } from "./corner-keeper.ts";
import { unbrokenHorizon } from "./unbroken-horizon.ts";
import { fourWinds } from "./four-winds.ts";
import { driftwood } from "./driftwood.ts";
import { cinderVow } from "./cinder-vow.ts";
import { emptyChair } from "./empty-chair.ts";
import { sickle } from "./sickle.ts";
import { ferryman } from "./ferryman.ts";
import { eclipse } from "./eclipse.ts";
import type { ArtPiece } from "./types.ts";
import { wick } from "./wick.ts";

export type { ArtPiece } from "./types.ts";

/** Art pieces keyed by `artId`. */
export const ART: Readonly<Record<string, ArtPiece>> = {
  wick,
  threshold,
  "dowsing-rod": dowsingRod,
  tidecall,
  undertow,
  shroud,
  ashfall,
  "hedge-charm": hedgeCharm,
  "chalk-sigil": chalkSigil,
  weathervane,
  dawnbell,
  mirrorglass,
  nettle,
  lodestone,
  astrolabe,
  "hollow-crown": hollowCrown,
  "comet-unbound": cometUnbound,
  "ninefold-gate": ninefoldGate,
  "sleeper-beneath": sleeperBeneath,
  "mirror-saint": mirrorSaint,
  "bone-oracle": boneOracle,
  "thousand-eyes": thousandEyes,
  tidemother,
  "salt-saint": saltSaint,
  "pale-lantern": paleLantern,
  "grand-orrery": grandOrrery,
  "choir-of-lamps": choirOfLamps,
  moonwell,
  unmaking,
  "pilgrims-road": pilgrimsRoad,
  "sealed-vault": sealedVault,
  "survey-chain": surveyChain,
  saltline,
  wildfire,
  "far-lantern": farLantern,
  cairn,
  "plumb-line": plumbLine,
  cornerstone,
  cartographer,
  "long-watch": longWatch,
  "buried-road": buriedRoad,
  "corner-keeper": cornerKeeper,
  "unbroken-horizon": unbrokenHorizon,
  "four-winds": fourWinds,
  driftwood,
  "cinder-vow": cinderVow,
  "empty-chair": emptyChair,
  sickle,
  ferryman,
  eclipse,
};

/** Every `artId` with art. */
export const ART_IDS = Object.keys(ART);
