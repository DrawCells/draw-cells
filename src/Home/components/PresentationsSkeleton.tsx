import {
  Card,
  CardActions,
  CardContent,
  Grid,
  Skeleton,
  Stack,
} from "@mui/material";
import React from "react";

const PLACEHOLDER_CARDS = 4;

// Stand-in for PresentationsList while the user's presentations stream in.
// Mirrors a card's layout (preview, title, id, actions) so the page doesn't
// jump when the real cards replace it.
export default function PresentationsSkeleton() {
  return (
    <Grid container spacing={2} aria-busy="true" aria-label="Loading presentations">
      {Array.from({ length: PLACEHOLDER_CARDS }, (_, i) => (
        <Grid key={i} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
          <Card>
            <Skeleton variant="rectangular" height={160} />
            <CardContent>
              <Skeleton variant="text" width="60%" sx={{ fontSize: "1.5rem" }} />
              <Skeleton variant="text" width="85%" />
            </CardContent>
            <CardActions>
              <Stack direction="row-reverse" spacing={2} width="100%">
                <Skeleton variant="rounded" width={80} height={36} />
                <Skeleton variant="rounded" width={96} height={36} />
              </Stack>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
