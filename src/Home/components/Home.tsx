"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import PresentationsList from "./PresentationsList";
import { setUser } from "../reducers";
import type { HomePresentation } from "../types";

interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAdmin?: boolean;
}

interface HomeProps {
  user: User;
  presentations: Record<string, HomePresentation>;
}

export default function Home({ user, presentations }: HomeProps) {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setUser(user));
  }, [dispatch, user]);

  // HomeHeader sits in the page's static shell and picks the user up from the
  // store once this streams in.
  return <PresentationsList user={user} initialPresentations={presentations} />;
}
