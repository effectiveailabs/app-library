import { useState } from 'react';
import { Home } from './features/home/Home';
import { ComparisonViewer } from './features/viewer/ComparisonViewer';

export function App() {
  const [comparisonId, setComparisonId] = useState<string | null>(null);

  if (comparisonId) {
    return <ComparisonViewer comparisonId={comparisonId} onBack={() => setComparisonId(null)} />;
  }
  return <Home onOpenComparison={setComparisonId} />;
}

export default App;
