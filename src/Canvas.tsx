import { useCallback, useEffect, useRef, useState } from "react";

type Rect = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor: string;
  topLeftRadius: number;
  topRightRadius: number;
  bottomLeftRadius: number;
  bottomRightRadius: number;
};

const generateId = () => {
  return Date.now().toString() + Math.random().toString(36).substring(2, 9);
};

const Canvas = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const drawingStateRef = useRef<{
    isDrawing: boolean;
    isDragging: boolean;
    startX: number;
    startY: number;
    dragOffsetX: number;
    dragOffsetY: number;
    selectRect: Rect | null;
    clickStartTime: number;
    hasMoved: boolean;
    fillColor: string;
  }>({
    isDrawing: false,
    isDragging: false,
    startX: 0,
    startY: 0,
    dragOffsetX: 0,
    dragOffsetY: 0,
    selectRect: null,
    clickStartTime: 0,
    hasMoved: false,
    fillColor: "gray",
  });

  const [rectList, setRectList] = useState<Rect[]>([]);
  const [tempRect, setTempRect] = useState<Omit<Rect, "id"> | null>(null);

  const FILE_COLORS = [
    "gray",
    "red",
    "green",
    "blue",
    "yellow",
    "pink",
    "purple",
  ];
  const BORDER_RADIUS = 15;
  const MIN_SIZE = 35;
  const CLICK_TIME_THRESHOLD = 150;

  const drawRect = useCallback((rect: Omit<Rect, "id">) => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    const {
      x,
      y,
      width,
      height,
      fillColor,
      topLeftRadius,
      topRightRadius,
      bottomLeftRadius,
      bottomRightRadius,
    } = rect;

    const tl = topLeftRadius || 0;
    const tr = topRightRadius || 0;
    const bl = bottomLeftRadius || 0;
    const br = bottomRightRadius || 0;

    ctx.beginPath();

    // top left
    ctx.moveTo(x + tl, y);

    // top right
    ctx.lineTo(x + width - tr, y);
    if (tr > 0) {
      ctx.quadraticCurveTo(x + width, y, x + width, y + tr);
    } else {
      ctx.lineTo(x + width, y);
    }

    // bottom right
    ctx.lineTo(x + width, y + height - br);
    if (br > 0) {
      ctx.quadraticCurveTo(x + width, y + height, x + width - br, y + height);
    } else {
      ctx.lineTo(x + width, y + height);
    }

    // bottom left
    ctx.lineTo(x + bl, y + height);
    if (bl > 0) {
      ctx.quadraticCurveTo(x, y + height, x, y + height - bl);
    } else {
      ctx.lineTo(x, y + height);
    }

    // top left
    ctx.lineTo(x, y + tl);
    if (tl > 0) {
      ctx.quadraticCurveTo(x, y, x + tl, y);
    } else {
      ctx.lineTo(x, y);
    }

    ctx.closePath();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = fillColor;
    ctx.fill();
  }, []);

  const drawCrossLine = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;

    // y-axis
    ctx.beginPath();
    ctx.moveTo(mousePosition.x, 0);
    ctx.lineTo(mousePosition.x, canvas.height);
    ctx.stroke();

    // x-axis
    ctx.beginPath();
    ctx.moveTo(0, mousePosition.y);
    ctx.lineTo(canvas.width, mousePosition.y);
    ctx.stroke();
  }, [mousePosition]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#99c2ff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (tempRect) {
      drawRect(tempRect);
    }

    rectList.forEach((rect) => {
      drawRect(rect);
    });

    drawCrossLine();
  }, [drawCrossLine, rectList, tempRect]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    ctxRef.current = ctx;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    setMousePosition({ x: canvas.width / 2, y: canvas.height / 2 });

    draw();
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  const getMousePosition = useCallback((e: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return { x, y };
  }, []);

  const getRectAtPosition = useCallback(
    (currentX: number, currentY: number) => {
      return rectList.find((rect) => {
        const { x, y, width, height } = rect;

        return (
          x <= currentX &&
          x + width >= currentX &&
          y <= currentY &&
          y + height >= currentY
        );
      });
    },
    [rectList]
  );

  const shouldCutRect = useCallback(
    (rect: Rect, crosshairX: number, crosshairY: number) => {
      const verticalIntersect =
        rect.x < crosshairX && rect.x + rect.width > crosshairX;
      const horizontalIntersect =
        rect.y < crosshairY && rect.y + rect.height > crosshairY;

      return verticalIntersect || horizontalIntersect;
    },
    []
  );

  const isAboveMinSize = useCallback(
    (rect: Rect, selectRect: Rect | null, startX: number) => {
      let { width, height } = rect;
      if (width > MIN_SIZE && height > MIN_SIZE) {
        return true;
      } else {
        if (width < MIN_SIZE && height > MIN_SIZE + 5) {
          return true;
        } else if (height < MIN_SIZE && width > MIN_SIZE + 5) {
          return true;
        } else {
          if (selectRect && selectRect?.id === rect?.id && startX) {
            setRectList((preR) => {
              let index = preR.findIndex((r) => r.id === rect?.id);
              if (index > -1) {
                let moveX = startX - rect.x;
                let mx = rect.x + moveX;
                preR[index].x = mx;
                return [...preR];
              } else {
                return preR;
              }
            });
          }
        }
      }
    },
    []
  );

  const cutReact = useCallback((rect: Rect, mouseX: number, mouseY: number) => {
    const { x, y, width, height } = rect;
    const rightEdge = x + width;
    const bottomEdge = y + height;

    let newRectList: Rect[] = [];

    const verticalIntersect = rect.x < mouseX && rightEdge > mouseX;
    const horizontalIntersect = rect.y < mouseY && bottomEdge > mouseY;

    if (verticalIntersect && horizontalIntersect) {
      // top left
      if (mouseX - x > 1 && mouseY - y > 1) {
        newRectList.push({
          id: generateId(),
          x,
          y,
          width: mouseX - x,
          height: mouseY - y,
          fillColor: rect.fillColor,
          topLeftRadius: rect.topLeftRadius,
          topRightRadius: 0,
          bottomLeftRadius: 0,
          bottomRightRadius: 0,
        });
      }
      // top right
      if (rightEdge - mouseX > 1 && mouseY - y > 1) {
        newRectList.push({
          id: generateId(),
          x: mouseX,
          y,
          width: rightEdge - mouseX,
          height: mouseY - y,
          fillColor: rect.fillColor,
          topLeftRadius: 0,
          topRightRadius: rect.topRightRadius,
          bottomLeftRadius: 0,
          bottomRightRadius: 0,
        });
      }

      // bottom left
      if (mouseX - x > 1 && bottomEdge - mouseY > 1) {
        newRectList.push({
          id: generateId(),
          x,
          y: mouseY,
          width: mouseX - x,
          height: bottomEdge - mouseY,
          fillColor: rect.fillColor,
          topLeftRadius: 0,
          topRightRadius: 0,
          bottomLeftRadius: rect.bottomLeftRadius,
          bottomRightRadius: 0,
        });
      }
      // bottom right
      if (rightEdge - mouseX > 1 && bottomEdge - mouseY > 1) {
        newRectList.push({
          id: generateId(),
          x: mouseX,
          y: mouseY,
          width: rightEdge - mouseX,
          height: bottomEdge - mouseY,
          fillColor: rect.fillColor,
          topLeftRadius: 0,
          topRightRadius: 0,
          bottomLeftRadius: 0,
          bottomRightRadius: rect.bottomRightRadius,
        });
      }
    } else if (verticalIntersect) {
      // left
      if (mouseX - x > 1) {
        newRectList.push({
          id: generateId(),
          x,
          y,
          width: mouseX - x,
          height,
          fillColor: rect.fillColor,
          topLeftRadius: rect.topLeftRadius,
          topRightRadius: 0,
          bottomLeftRadius: rect.bottomLeftRadius,
          bottomRightRadius: 0,
        });
      }
      // right
      if (rightEdge - mouseX > 1) {
        newRectList.push({
          id: generateId(),
          x: mouseX,
          y,
          width: rightEdge - mouseX,
          height,
          fillColor: rect.fillColor,
          topLeftRadius: 0,
          topRightRadius: rect.topRightRadius,
          bottomLeftRadius: 0,
          bottomRightRadius: rect.bottomRightRadius,
        });
      }
    } else if (horizontalIntersect) {
      // top
      if (mouseY - y > 1) {
        newRectList.push({
          id: generateId(),
          x,
          y,
          width,
          height: mouseY - y,
          fillColor: rect.fillColor,
          topLeftRadius: rect.topLeftRadius,
          topRightRadius: rect.topRightRadius,
          bottomLeftRadius: 0,
          bottomRightRadius: 0,
        });
      }
      // bottom
      if (bottomEdge - mouseY > 1) {
        newRectList.push({
          id: generateId(),
          x,
          y: mouseY,
          width,
          height: bottomEdge - mouseY,
          fillColor: rect.fillColor,
          topLeftRadius: 0,
          topRightRadius: 0,
          bottomLeftRadius: rect.bottomLeftRadius,
          bottomRightRadius: rect.bottomRightRadius,
        });
      }
    }

    return newRectList;
  }, []);

  const cutAllInterReact = useCallback(
    (
      crosshairX: number,
      crosshairY: number,
      selectRect: Rect | null,
      startX: number
    ) => {
      setRectList((prev) => {
        const cutRectList = prev.filter(
          (rect) =>
            shouldCutRect(rect, crosshairX, crosshairY) &&
            isAboveMinSize(rect, selectRect, startX)
        );

        if (cutRectList.length === 0) return prev;

        const newRectList = [...prev];

        cutRectList.forEach((cutRect) => {
          const index = newRectList.findIndex((rect) => cutRect.id === rect.id);
          if (index > -1) {
            const cutRects = cutReact(cutRect, crosshairX, crosshairY);
            newRectList.splice(index, 1, ...cutRects);
          }
        });

        return newRectList;
      });
    },
    [shouldCutRect, isAboveMinSize, cutReact]
  );

  const handleRectMove = useCallback(
    (selectRect: Rect | null, x: number, y: number) => {
      if (!selectRect) return;

      setRectList((prev) =>
        prev.map((rect) => {
          if (rect.id === selectRect.id) {
            return {
              ...rect,
              x: x - drawingStateRef.current.dragOffsetX,
              y: y - drawingStateRef.current.dragOffsetY,
            };
          }
          return rect;
        })
      );
    },
    [setRectList]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const { x, y } = getMousePosition(e.nativeEvent);
      setMousePosition({ x, y });
      const state = drawingStateRef.current;

      if (state.isDragging && state.selectRect) {
        handleRectMove(state.selectRect, x, y);
      } else if (state.isDrawing) {
        state.hasMoved = true;

        state.dragOffsetX = x - state.startX;
        state.dragOffsetY = y - state.startY;
        const width = Math.abs(state.dragOffsetX);
        const height = Math.abs(state.dragOffsetY);

        setTempRect({
          x: Math.min(state.startX, x),
          y: Math.min(state.startY, y),
          width: Math.abs(width),
          height: Math.abs(height),
          fillColor: state.fillColor,
          topLeftRadius: BORDER_RADIUS,
          topRightRadius: BORDER_RADIUS,
          bottomLeftRadius: BORDER_RADIUS,
          bottomRightRadius: BORDER_RADIUS,
        });
      }
    },
    [getMousePosition]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const { x, y } = getMousePosition(e.nativeEvent);
      const state = drawingStateRef.current;
      state.clickStartTime = Date.now();
      state.hasMoved = false;
      const currentRectAtThisPosition = getRectAtPosition(x, y);

      if (currentRectAtThisPosition) {
        state.selectRect = currentRectAtThisPosition;
        state.isDragging = true;
        state.dragOffsetX = x - currentRectAtThisPosition.x;
        state.dragOffsetY = y - currentRectAtThisPosition.y;

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.style.cursor = "grabbing";
      } else {
        state.isDrawing = true;
        state.startX = x;
        state.startY = y;
      }
    },
    [getMousePosition, getRectAtPosition]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const state = drawingStateRef.current;
      const canvas = canvasRef.current;
      const { x, y } = getMousePosition(e.nativeEvent);

      if (canvas) {
        canvas.style.cursor = "crosshair";
      }

      const clickDuration = Date.now() - state.clickStartTime;

      if (clickDuration < CLICK_TIME_THRESHOLD && !state.hasMoved) {
        cutAllInterReact(x, y, state.selectRect, state.dragOffsetX);
      } else if (state.hasMoved && tempRect) {
        const rect = {
          ...tempRect,
          id: generateId(),
        };
        setRectList((prev) => [...prev, rect]);
        setTempRect(null);
        state.fillColor =
          FILE_COLORS[Math.floor(Math.random() * FILE_COLORS.length)];
      }

      state.selectRect = null;
      state.isDragging = false;
      state.clickStartTime = 0;
      state.isDrawing = false;
    },
    [tempRect, getMousePosition, cutAllInterReact]
  );

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
    />
  );
};

export default Canvas;
