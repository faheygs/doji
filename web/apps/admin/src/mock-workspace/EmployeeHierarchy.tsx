import { useState } from 'react';
import { Link } from './navigation';
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { Person } from './Patterns';
import type { Employee } from './model';

function Branch({
  employee,
  employees,
  query,
  ancestors = [],
}: {
  employee: Employee;
  employees: Employee[];
  query: string;
  ancestors?: string[];
}) {
  const [expanded, setExpanded] = useState(true);
  const children = employees.filter(
    (e) => e.managerUsername === employee.username && !ancestors.includes(e.username),
  );
  const manager = employees.find((e) => e.username === employee.managerUsername);
  return (
    <ListItem disablePadding sx={{ display: 'block' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', py: 1 }}>
        {children.length ? (
          <Tooltip title={expanded ? 'Collapse reports' : 'Expand reports'}>
            <IconButton
              aria-label={`${expanded ? 'Collapse' : 'Expand'} reports for ${employee.name}`}
              aria-expanded={expanded}
              aria-controls={'reports-' + employee.username}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <ExpandMore /> : <ChevronRight />}
            </IconButton>
          </Tooltip>
        ) : (
          <Box sx={{ width: 40, flexShrink: 0 }} />
        )}
        <ListItemButton
          component={Link}
          to={'/directory/' + employee.username + '?' + query}
          aria-label={'View profile for ' + employee.name}
          sx={{ border: '1px solid', borderColor: 'divider', p: 2, gap: 2, flexWrap: 'wrap' }}
        >
          <Person name={employee.name} secondary={employee.title} size={40} />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
            {manager
              ? 'Reports to ' + manager.name
              : employee.managerUsername
                ? 'Manager not in active directory'
                : 'Primary owner'}
          </Typography>
          {children.length > 0 && (
            <Chip size="small" variant="outlined" label={`${children.length} direct reports`} />
          )}
        </ListItemButton>
      </Stack>
      {children.length > 0 && (
        <Collapse in={expanded} id={'reports-' + employee.username}>
          <List
            disablePadding
            aria-label={'Reports to ' + employee.name}
            sx={{ ml: { xs: 2, md: 4 }, pl: 2, borderLeft: '1px solid', borderColor: 'divider' }}
          >
            {children.map((child) => (
              <Branch
                key={child.username}
                employee={child}
                employees={employees}
                query={query}
                ancestors={[...ancestors, employee.username]}
              />
            ))}
          </List>
        </Collapse>
      )}
    </ListItem>
  );
}

export function EmployeeHierarchy({ employees, query }: { employees: Employee[]; query: string }) {
  const roots = employees.filter(
    (e) =>
      !e.managerUsername || !employees.some((manager) => manager.username === e.managerUsername),
  );
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography component="h2" variant="h6">
        Reporting hierarchy
      </Typography>
      <Typography color="text.secondary" variant="body2" sx={{ mt: 1, mb: 2 }}>
        All active employees. Expand a manager’s reports or select a person to open their profile.
        Table filters are retained separately.
      </Typography>
      <List disablePadding aria-label="Employee reporting hierarchy">
        {roots.map((employee) => (
          <Branch key={employee.username} employee={employee} employees={employees} query={query} />
        ))}
      </List>
      {!roots.length && <Typography>No reporting hierarchy is available.</Typography>}
    </Paper>
  );
}
