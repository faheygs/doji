import { Navigate, Route, Routes } from 'react-router-dom';
import { MockProvider } from '../src/mock-workspace/state';
import { MockWorkspace } from '../src/mock-workspace/Workspace';

// Reuse the whole designed experience. Its in-memory state has no live transport.
export function DevelopmentDesign() {
  return (
    <MockProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/moderation" replace />} />
        <Route path="*" element={<MockWorkspace />} />
      </Routes>
    </MockProvider>
  );
}
