import { Link } from 'react-router-dom';
import { Box, Card, CardActionArea, CardContent, Typography } from '@mui/material';
import type { EmployeeGroup } from '@doji/portal-data/employee-access';

export const groupsPath = '/administration/access?tab=groups';
export const groupPath = (id: string) => `/administration/access/groups/${encodeURIComponent(id)}`;
export const employeePath = (id: string) => `/administration/access/employees/${encodeURIComponent(id)}`;

export function EmployeeGroups({ groups }: { groups: EmployeeGroup[] }) {
  if (!groups.length) return <Typography color="text.secondary">No groups yet. Create a group to get started.</Typography>;
  return <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))', lg: 'repeat(3,minmax(0,1fr))' }, gap: 2 }}>
    {groups.map(group => <Card key={group.id} variant="outlined">
      <CardActionArea component={Link} to={groupPath(group.id)} sx={{ height: '100%' }}>
        <CardContent sx={{ p: 3 }}>
          <Typography component="h2" variant="h6" sx={{ overflowWrap: 'anywhere', mb: 1 }}>{group.name}</Typography>
          <Typography color="text.secondary">{group.members.length} {group.members.length === 1 ? 'member' : 'members'}</Typography>
        </CardContent>
      </CardActionArea>
    </Card>)}
  </Box>;
}
