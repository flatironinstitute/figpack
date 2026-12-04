/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { FunctionComponent, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import FPEditableNotes from "./views/EditableNotes/FPEditableNotes";
import FPLossyVideo from "./views/LossyVideo/FPLossyVideo";
import FPFmriBold from "./views/FmriBold/FPFmriBold";
import FPMultiChannelIntervals from "./views/MultiChannelIntervals/FPMultiChannelIntervals";
import FPLinearDecode from "./views/LinearDecode/FPLinearDecode";
import FPMEAMovie from "./views/MEAMovie/FPMEAMovie";
import FPClusterLens from "./views/ClusterLens/FPClusterLens";
import FPSphereEmbedding from "./views/SphereEmbedding/FPSphereEmbedding";
import FPStackedTraces from "./views/StackedTraces/FPStackedTraces";
import FPLinkedTrajectories from "./views/LinkedTrajectories/FPLinkedTrajectories";
import FPLinkedCurves from "./views/LinkedCurves/FPLinkedCurves";
import FPRingRaster from "./views/RingRaster/FPRingRaster";
import FPFieldMovie from "./views/FieldMovie/FPFieldMovie";
import {
  FPViewComponent,
  FPViewContext,
  RenderParams,
  ZarrGroup,
} from "./figpack-interface";
import decodeMp4ToByteArray from "./decodeMp4ToByteArray";

// Declare global types for figpack extension system
export {};

type ComponentWrapperProps = {
  zarrGroup: ZarrGroup;
  width: number;
  height: number;
  onResize: (callback: (width: number, height: number) => void) => void;
  onDataChange: (callback: (zarrGroup: ZarrGroup) => void) => void;
  contexts: { [key: string]: FPViewContext };
  component: React.ComponentType<any>;
};

// eslint-disable-next-line react-refresh/only-export-components
const ComponentWrapper: FunctionComponent<ComponentWrapperProps> = ({
  zarrGroup,
  width,
  height,
  onResize,
  onDataChange,
  contexts,
  component: Component,
}) => {
  const [internalWidth, setInternalWidth] = useState(width);
  const [internalHeight, setInternalHeight] = useState(height);
  const [internalZarrGroup, setInternalZarrGroup] = useState(zarrGroup);

  useEffect(() => {
    onResize((newWidth, newHeight) => {
      setInternalWidth(newWidth);
      setInternalHeight(newHeight);
    });
    onDataChange((newZarrGroup) => {
      setInternalZarrGroup(newZarrGroup);
    });
  }, [onResize, onDataChange]);

  return (
    <Component
      zarrGroup={internalZarrGroup}
      width={internalWidth}
      height={internalHeight}
      contexts={contexts}
    />
  );
};

const makeRenderFunction = (Component: React.ComponentType<any>) => {
  return (a: RenderParams) => {
    const {
      container,
      zarrGroup,
      width,
      height,
      onResize,
      onDataChange,
      contexts,
    } = a;
    const root = createRoot(container);
    root.render(
      <ComponentWrapper
        zarrGroup={zarrGroup}
        width={width}
        height={height}
        onResize={onResize}
        onDataChange={onDataChange}
        contexts={contexts}
        component={Component}
      />,
    );
  };
};

const registerExtension = () => {
  // Register view components
  const registerFPViewComponent: (v: FPViewComponent) => void = (window as any)
    .figpack_p1.registerFPViewComponent;
  registerFPViewComponent({
    name: "experimental.EditableNotes",
    render: makeRenderFunction(FPEditableNotes),
  });
  registerFPViewComponent({
    name: "experimental.LossyVideo",
    render: makeRenderFunction(FPLossyVideo),
  });
  registerFPViewComponent({
    name: "experimental.FmriBold",
    render: makeRenderFunction(FPFmriBold),
  });
  registerFPViewComponent({
    name: "experimental.MultiChannelIntervals",
    render: makeRenderFunction(FPMultiChannelIntervals),
  });
  registerFPViewComponent({
    name: "experimental.LinearDecode",
    render: makeRenderFunction(FPLinearDecode),
  });
  registerFPViewComponent({
    name: "experimental.MEAMovie",
    render: makeRenderFunction(FPMEAMovie),
  });
  registerFPViewComponent({
    name: "experimental.ClusterLens",
    render: makeRenderFunction(FPClusterLens),
  });
  registerFPViewComponent({
    name: "experimental.SphereEmbedding",
    render: makeRenderFunction(FPSphereEmbedding),
  });
  registerFPViewComponent({
    name: "experimental.StackedTraces",
    render: makeRenderFunction(FPStackedTraces),
  });
  registerFPViewComponent({
    name: "experimental.LinkedTrajectories",
    render: makeRenderFunction(FPLinkedTrajectories),
  });
  registerFPViewComponent({
    name: "experimental.LinkedCurves",
    render: makeRenderFunction(FPLinkedCurves),
  });
  registerFPViewComponent({
    name: "experimental.RingRaster",
    render: makeRenderFunction(FPRingRaster),
  });
  registerFPViewComponent({
    name: "experimental.FieldMovie",
    render: makeRenderFunction(FPFieldMovie),
  });

  // Register custom Zarr decoder for 'mp4' codec
  const registerCustomZarrDecoder: (
    name: string,
    decoder: (chunk: ArrayBuffer) => Promise<any>,
  ) => void = (window as any).figpack_p1.registerCustomZarrDecoder;
  if (registerCustomZarrDecoder) {
    registerCustomZarrDecoder("mp4", decodeMp4ToByteArray);
  } else {
    console.warn("No registerCustomZarrDecoder function found");
    return;
  }

  // Register extension
  const registerFPExtension: (e: { name: string }) => void = (window as any)
    .figpack_p1.registerFPExtension;
  registerFPExtension({ name: "figpack-experimental" });
};

registerExtension();
