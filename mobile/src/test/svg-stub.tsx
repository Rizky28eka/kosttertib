import React from "react";

const host = (name: string) => {
  const C = ({ children, ...p }: Record<string, unknown> & { children?: React.ReactNode }) =>
    React.createElement(name, p, children);
  return C;
};
const Svg = host("Svg");
export default Svg;
export const Circle = host("Circle");
export const Path = host("Path");
export const Rect = host("Rect");
