import { Box, CardActionArea, Paper, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { useMock } from './state';
import { workspaces } from './workspaces';

// Prototype directory only, not a product landing page or sign-in destination.
export function PreviewIndex() {
  const { availableWorkspaces } = useMock();
  return (
    <Box component="main" sx={{ p: { xs: 3, md: 6 }, maxWidth: 1100, mx: 'auto' }}>
      <Typography component="h1" variant="h4" tabIndex={-1}>
        Portal previews
      </Typography>
      <Typography color="text.secondary" sx={{ my: 2 }}>
        Choose a mock to review. This index is not a shared employee entry page. Each portal has its
        own direct URL and purpose.
      </Typography>
      <Typography variant="body2" sx={{ mb: 4 }}>
        One employee identity and MFA setup across permitted portals. This preview uses sample data
        only; it does not authenticate or collect credentials.
      </Typography>
      <Stack spacing={2}>
        {availableWorkspaces.map((id) => (
          <Paper variant="outlined" key={id}>
            <CardActionArea component={Link} to={'/' + id} sx={{ p: 3 }}>
              <Typography component="h2" variant="h6">
                {workspaces[id].name}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                {workspaces[id].description}
              </Typography>
            </CardActionArea>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}
