"use client";

import { Box, IconButton, ListItemIcon, Menu, MenuItem, Typography } from "@mui/material";
import Link from "next/link";
import React, { useState } from "react";
import Icon from "../../ui/Icon";
import { editedLabel } from "../editedLabel";
import { color } from "../../ui/tokens";

interface PresentationCardProps {
  id: string;
  title: string;
  previewImage?: string;
  // ISO time of the last edit, and the viewer's clock (null until mounted).
  editedAt?: string;
  now: Date | null;
  onDelete: () => void;
}

// A presentation on the home page (design system: PresentationCard): a 16:9
// thumbnail of the first frame that opens it, the title, and its actions in
// the ⋯ menu rather than as buttons on the card. No IDs on screen.
export default function PresentationCard({
  id,
  title,
  previewImage,
  editedAt,
  now,
  onDelete,
}: PresentationCardProps) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const href = `/presentations/${id}`;
  const name = title.trim();

  return (
    <Box
      component="article"
      sx={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        bgcolor: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: "var(--radius-xl)",
        transition: "box-shadow .15s, border-color .15s",
        "&:hover": { borderColor: "#C9DDD1", boxShadow: "var(--shadow-card-hover)" },
        "&:hover .card-overlay, &:focus-within .card-overlay": { opacity: 1 },
        "&:hover .card-more, & .card-more[aria-expanded='true']": { opacity: 1 },
      }}
    >
      <Box
        component={Link}
        href={href}
        prefetch={false}
        aria-label={`Edit ${name || "Untitled presentation"}`}
        sx={{
          position: "relative",
          display: "block",
          aspectRatio: "16 / 9",
          overflow: "hidden",
          borderRadius: "13px 13px 0 0",
          borderBottom: "1px solid var(--hairline)",
          bgcolor: "var(--fill)",
          "&:focus-visible": { outline: `2px solid ${color.accent}`, outlineOffset: 2 },
        }}
      >
        {previewImage && (
          <Box
            component="img"
            src={previewImage}
            alt=""
            loading="lazy"
            sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        )}
        <Box
          className="card-overlay"
          aria-hidden="true"
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: "rgba(23,34,29,.28)",
            opacity: 0,
            transition: "opacity .15s",
          }}
        >
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              height: 36,
              px: 1.75,
              borderRadius: "var(--radius-full)",
              bgcolor: "var(--surface)",
              color: "var(--brand)",
              fontSize: 13,
              fontWeight: 600,
              boxShadow: "0 6px 16px rgba(23,34,29,.25)",
            }}
          >
            <Icon name="edit" size={14} />
            Edit
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, p: "12px 8px 14px 14px" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            component="h3"
            sx={{
              m: 0,
              fontSize: 15,
              lineHeight: "20px",
              fontWeight: name ? 600 : 500,
              fontStyle: name ? "normal" : "italic",
              color: name ? "var(--ink)" : "var(--muted)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            <Box
              component={Link}
              href={href}
              prefetch={false}
              sx={{ color: "inherit", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
            >
              {name || "Untitled presentation"}
            </Box>
          </Typography>
          {/* Keeps its line while the label waits for the viewer's clock. */}
          <Typography sx={{ mt: 0.5, fontSize: 12, lineHeight: "16px", color: "var(--muted)", minHeight: 16 }}>
            {editedAt && now ? editedLabel(editedAt, now) : ""}
          </Typography>
        </Box>
        <IconButton
          className="card-more"
          aria-label={`More options for ${name || "Untitled presentation"}`}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuAnchor)}
          onClick={(e) => setMenuAnchor(e.currentTarget)}
          sx={{
            width: 32,
            height: 32,
            color: "var(--ink-3)",
            opacity: 0.55,
            "&:hover": { bgcolor: "var(--hover)", color: "var(--ink)" },
            "&:focus-visible": { opacity: 1 },
          }}
        >
          <Icon name="more" size={18} />
        </IconButton>
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{ paper: { sx: { minWidth: 196 } } }}
        >
          <MenuItem
            onClick={() => {
              setMenuAnchor(null);
              onDelete();
            }}
            sx={{ color: "var(--danger)" }}
          >
            <ListItemIcon sx={{ color: "inherit", minWidth: "28px !important" }}>
              <Icon name="trash" size={15} />
            </ListItemIcon>
            Delete
          </MenuItem>
        </Menu>
      </Box>
    </Box>
  );
}
