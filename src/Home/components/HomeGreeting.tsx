"use client";

import { Typography } from "@mui/material";
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import State from "../../stateInterface";

function partOfDay(hour: number): string {
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

// "Good evening, Cristian" above the home page title. The page shell is
// prerendered, so the time of day is read in the browser after mount (the
// server's clock and timezone aren't the viewer's), and the name arrives with
// the session. Until both are known the line keeps its height, empty, so the
// title doesn't move.
export default function HomeGreeting() {
  const user = useSelector((state: State) => state.home.user);
  const [greeting, setGreeting] = useState<string | null>(null);

  useEffect(() => {
    setGreeting(`Good ${partOfDay(new Date().getHours())}`);
  }, []);

  const firstName = (user?.displayName ?? "").trim().split(/\s+/)[0];
  const text = greeting && user ? (firstName ? `${greeting}, ${firstName}` : greeting) : "";

  return (
    <Typography sx={{ m: 0, fontSize: 14, lineHeight: "20px", color: "var(--muted)", minHeight: 20 }}>
      {text}
    </Typography>
  );
}
