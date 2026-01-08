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

const Canvas = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const drawingStateRef = useRef({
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
  const [tempRect, setTempRect] = useState<Rect | null>(null);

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

  const drawRect = useCallback((rect: Rect) => {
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

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const { x, y } = getMousePosition(e.nativeEvent);
      setMousePosition({ x, y });
      const state = drawingStateRef.current;
      if (state.isDrawing) {
        state.hasMoved = true;

        state.dragOffsetX = x - state.startX;
        state.dragOffsetY = y - state.startY;
        const width = Math.abs(state.dragOffsetX);
        const height = Math.abs(state.dragOffsetY);

        setTempRect({
          id: Date.now() + Math.random().toString(),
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
      state.isDrawing = true;
      state.startX = x;
      state.startY = y;
      state.clickStartTime = Date.now();
      state.hasMoved = false;
    },
    [getMousePosition]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const state = drawingStateRef.current;
      if (state.hasMoved && tempRect) {
        setRectList((prev) => [...prev, tempRect]);
        setTempRect(null);
      }
      state.isDrawing = false;
      state.fillColor =
        FILE_COLORS[Math.floor(Math.random() * FILE_COLORS.length)];
    },
    [tempRect]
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
