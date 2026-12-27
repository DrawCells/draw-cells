import { useDragLayer } from "react-dnd";
import { useSelector } from "react-redux";
import { LAYER_DRAG_TYPE, LayerDragPreview } from "../../Sidebars/components/LayersPanel";
import { PresetDragPreview } from "../../Sidebars/components/PresetsPanels";
import { PRESET_DRAG_TYPE } from "../../Sidebars/presets";
import BaseSpritePreview from "../../Sprites/BaseSpritePreview";
import State from "../../stateInterface";

const layerStyles: any = {
  position: "fixed",
  pointerEvents: "none",
  zIndex: 100,
  left: 0,
  top: 0,
  width: "100%",
  height: "100%",
};

export const CustomDragLayer = () => {
  const canvasScale = useSelector((state: State) => state.canvas.scale);
  const { itemType, isDragging, item, pointerOffset, initialSourceOffset, sourceOffset } = useDragLayer(
    (monitor) => ({
      item: monitor.getItem(),
      itemType: monitor.getItemType(),
      pointerOffset: monitor.getClientOffset(),
      initialSourceOffset: monitor.getInitialSourceClientOffset(),
      sourceOffset: monitor.getSourceClientOffset(),
      isDragging: monitor.isDragging(),
    }),
  );
  function renderItem() {
    switch (itemType) {
      case "SPRITE":
        return (
          <BaseSpritePreview
            id={item.id}
            position={{ x: item.x, y: item.y }}
            backgroundUrl={item.backgroundUrl}
            scale={item.scale * canvasScale}
            zIndex={item.zIndex}
            width={item.width}
            height={item.height}
            rotation={item.rotation}
            name={item.name}
            ratio={item.ratio}
          />
        );
      case PRESET_DRAG_TYPE:
        return <PresetDragPreview preset={item.preset} />;
      default:
        return null;
    }
  }

  if (!isDragging || !pointerOffset) return null;

  // A layer row follows the pointer up and down from where it was picked up,
  // staying in line with the list.
  if (itemType === LAYER_DRAG_TYPE) {
    if (!initialSourceOffset || !sourceOffset) return null;
    const rowTransform = `translate(${initialSourceOffset.x}px, ${sourceOffset.y}px)`;
    return (
      <div style={layerStyles}>
        <div style={{ display: "inline-block", transform: rowTransform, WebkitTransform: rowTransform }}>
          <LayerDragPreview item={item} />
        </div>
      </div>
    );
  }

  // Anchor every preview to the actual mouse pointer, centered on it via the
  // element's own box, rather than the dragged source element's top-left (which
  // floats the ghost away from the cursor). The drop handler maps the same
  // pointer to canvas coords, so preview and dropped item land together.
  const transform = `translate(${pointerOffset.x}px, ${pointerOffset.y}px) translate(-50%, -50%)`;

  return (
    <div style={layerStyles}>
      <div style={{ display: "inline-block", transform, WebkitTransform: transform }}>
        {renderItem()}
      </div>
    </div>
  );
};
