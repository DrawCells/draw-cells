"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import PresentationsList from "./PresentationsList";
import { setUser } from "../reducers";

interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAdmin?: boolean;
}

interface HomeProps {
  user: User;
  presentations: Record<string, { title: string; previewImage?: string }>;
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
