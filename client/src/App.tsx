import { MusicPlayerProvider } from './hooks/useAudioPlayer';
import { TvOsProvider } from './hooks/useTvOsState';
import { TvOsShell } from './modes/TvOsShell';
import { MobileRemoteView } from './modes/remote/MobileRemoteView';

export function App() {
  const isRemote =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/remote');

  if (isRemote) {
    return <MobileRemoteView />;
  }

  return (
    <MusicPlayerProvider>
      <TvOsProvider>
        <TvOsShell />
      </TvOsProvider>
    </MusicPlayerProvider>
  );
}

export default App;
