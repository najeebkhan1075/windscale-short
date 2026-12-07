import React from "react";
import { Composition } from "remotion";
import { WindscaleShort, WINDSCALE_FRAMES } from "./videos/windscale/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="WindscaleShort" component={WindscaleShort} durationInFrames={WINDSCALE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
