import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  Tab,
  Tabs,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Link, useLocation } from 'react-router-dom';
import { Heading } from './RecordPrimitives';

/** Presentation shared by the offline design and authorized Dev report. */
export function ReportRecordLayout({
  title,
  description,
  back,
  action,
  sidebar,
  summary,
  tab,
  setTab,
  panels,
  tabLabels = ['Evidence', 'Review', 'Activity'],
  casePanel = false,
  reference,
  persistentReview = false,
  detailLabels = ['Report details', 'Report ID', 'Reported category'],
}: {
  title: string;
  description: string;
  back: string;
  action: ReactNode;
  sidebar?: ReactNode;
  summary?: ReactNode;
  tab: number;
  setTab(value: number): void;
  panels: ReactNode[];
  tabLabels?: readonly string[];
  casePanel?: boolean;
  reference?: string;
  persistentReview?: boolean;
  detailLabels?: readonly [string, string, string];
}) {
  const location = useLocation();
  const tabs = (
    <Tabs value={tab} onChange={(_, value: number) => setTab(value)} aria-label="Report sections">
      {tabLabels.map((label, index) => (
        <Tab
          key={label}
          label={label}
          id={'report-tab-' + index}
          aria-controls={'report-panel-' + index}
        />
      ))}
    </Tabs>
  );
  const content = panels.map((panel, index) => (
    <Box
      key={index}
      role="tabpanel"
      id={'report-panel-' + index}
      aria-labelledby={'report-tab-' + index}
      hidden={tab !== index}
    >
      {panel}
    </Box>
  ));
  if (casePanel)
    return (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '300px minmax(0, 1fr)' },
          gap: 3,
          alignItems: 'start',
          width: '100%',
        }}
      >
        <Box sx={{ alignSelf: 'center' }}>
          <Button component={Link} to={back} state={location.state} variant="outlined" size="small">
            Back
          </Button>
        </Box>
        <Box sx={{ minWidth: 0, borderBottom: persistentReview ? 0 : 1, borderColor: 'divider' }}>
          {!persistentReview && tabs}
        </Box>
        <Card
          component="aside"
          aria-label="Case details"
          variant="outlined"
          sx={{
            position: { lg: 'sticky' },
            top: 124,
            maxHeight: { lg: 'calc(100dvh - 140px)' },
            overflowY: 'auto',
          }}
        >
          <Box sx={{ px: 2.5, py: 2, borderTop: 3, borderColor: 'secondary.main' }}>
            <Typography component="h1" variant="h6">
              {detailLabels[0]}
            </Typography>
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            <Stack spacing={2}>
              <Box component="dl" sx={{ m: 0 }}>
                <Typography component="dt" variant="caption" color="text.secondary">
                  {detailLabels[1]}
                </Typography>
                <Typography component="dd" variant="subtitle1" sx={{ m: 0, mb: 1.5 }}>
                  {reference ?? description}
                </Typography>
                <Typography component="dt" variant="caption" color="text.secondary">
                  {detailLabels[2]}
                </Typography>
                <Typography
                  component="dd"
                  variant="subtitle1"
                  sx={{ m: 0, overflowWrap: 'anywhere' }}
                >
                  {title}
                </Typography>
              </Box>
              {summary}
              {action && (
                <>
                  <Divider />
                  <Box sx={{ '& > .MuiButton-root': { width: '100%' } }}>{action}</Box>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ minWidth: 0, containerType: 'inline-size', containerName: 'report-workspace' }}>
          {persistentReview ? (
            <Stack spacing={3}>
              {panels[0]}
              {panels.slice(1).map((panel, index) => (
                <Accordion
                  key={tabLabels[index + 1]}
                  expanded={tab === index + 1}
                  onChange={(_, expanded) => setTab(expanded ? index + 1 : 0)}
                >
                  <AccordionSummary
                    expandIcon={<ExpandMore />}
                    id={`report-extra-${index}`}
                    aria-controls={`report-extra-content-${index}`}
                  >
                    <Typography component="span" variant="h6">
                      {tabLabels[index + 1]}
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>{panel}</AccordionDetails>
                </Accordion>
              ))}
            </Stack>
          ) : (
            content
          )}
        </Box>
      </Box>
    );
  return (
    <Stack spacing={3} sx={summary ? { maxWidth: 1600, width: '100%', mx: 'auto' } : undefined}>
      <Button component={Link} to={back} state={location.state} sx={{ alignSelf: 'flex-start' }}>
        Back
      </Button>
      <Box
        component="section"
        aria-label="Record header"
        sx={{
          py: 2,
          bgcolor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Heading title={title} description={description} action={action} />
        {summary}
      </Box>
      {tabs}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: sidebar
            ? { xs: '1fr', lg: 'minmax(0, 2fr) minmax(280px, 1fr)' }
            : 'minmax(0, 1fr)',
          gap: 3,
          alignItems: 'start',
        }}
      >
        <Box sx={{ minWidth: 0 }}>{content}</Box>
        {sidebar && (
          <Stack spacing={3} data-report-sidebar>
            {sidebar}
          </Stack>
        )}
      </Box>
    </Stack>
  );
}
