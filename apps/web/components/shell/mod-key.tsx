"use client";

import { useEffect, useState } from "react";
import { Kbd } from "@myos/ui";

/** The ⌘/Ctrl key as THIS computer names it. */
export function ModKey() {
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/mac|iphone|ipad/i.test(navigator.userAgent)), []);
  return <Kbd size="sm">{mac ? "⌘" : "Ctrl"}</Kbd>;
}
