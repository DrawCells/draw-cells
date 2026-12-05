"use client";

import { AppBar, Box, Button, Menu, MenuItem, Toolbar } from "@mui/material";
import React, { useState } from "react";
import { useSelector } from "react-redux";
import State from "../../stateInterface";
import { logoutAction } from "../../../app/login/actions";
import { useRouter } from "next/navigation";
import FeedbackButton from "../../Feedback/components/FeedbackButton";
import { reloadInto } from "../../Auth/navigation";
import Icon from "../../ui/Icon";
import { color, PAGE_MAX_WIDTH } from "../../ui/tokens";

// The brand-green bar on full pages (the home page). Creating a presentation
// lives in the page heading (HomeActions), not here.
const HomeHeader = () => {
  const user = useSelector((state: State) => state.home.user);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const router = useRouter();

  // A full load to /login drops this user's pages and store from the tab, so
  // the next account to sign in starts clean (reloadInto).
  const handleLogOut = async () => {
    await logoutAction();
    reloadInto("/login");
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const name = user?.displayName || user?.email || "";

  return (
    <AppBar position="static" style={{ zIndex: 25 }}>
      <Toolbar
        disableGutters
        sx={{
          minHeight: { xs: 56 },
          width: "100%",
          maxWidth: PAGE_MAX_WIDTH,
          mx: "auto",
          px: 3,
          boxSizing: "border-box",
          gap: 1,
        }}
      >
        <Box sx={{ flexGrow: 1, display: "flex", alignItems: "center" }}>
          <img
            src="/assets/logo/scillustrate-logo-white-no-padding.png"
            alt="Scillustrate"
            style={{ height: 28, marginBottom: 6, display: "block" }}
          />
        </Box>
        {/* undefined means the session hasn't streamed in yet: show neither. */}
        {user === null && (
          <Button
            size="small"
            onClick={() => router.push("/login")}
            sx={onBrandOutlineSx}
          >
            Log in
          </Button>
        )}
        {user && (
          <>
            <Box sx={{ color: color["on-brand-muted"], display: "flex" }}>
              <FeedbackButton />
            </Box>
            <Button
              onClick={(e) => setAnchorEl(e.currentTarget)}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchorEl)}
              endIcon={<Icon name="chevron-down" size={14} />}
              sx={{
                color: color.surface,
                pl: 0.5,
                pr: 1.5,
                "& .MuiButton-endIcon": { color: color["on-brand-muted"], ml: 0.5 },
                "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  width: 28,
                  height: 28,
                  mr: 1,
                  borderRadius: "var(--radius-full)",
                  bgcolor: "var(--mint)",
                  color: "var(--mint-ink)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {name.charAt(0).toUpperCase()}
              </Box>
              {user.displayName}
            </Button>
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              slotProps={{ paper: { sx: { mt: 0.5, minWidth: 180 } } }}
              keepMounted
              open={Boolean(anchorEl)}
              onClose={handleClose}
            >
              <MenuItem onClick={handleClose}>Profile</MenuItem>
              {user.isAdmin && (
                <MenuItem
                  onClick={() => {
                    handleClose();
                    router.push("/admin");
                  }}
                >
                  Admin
                </MenuItem>
              )}
              <MenuItem onClick={handleLogOut}>Log out</MenuItem>
            </Menu>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
};

// Button "on-brand": a quiet outline for secondary actions on the green bar.
const onBrandOutlineSx = {
  color: color.surface,
  border: "1px solid rgba(255,255,255,0.25)",
  "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
};

export default HomeHeader;
