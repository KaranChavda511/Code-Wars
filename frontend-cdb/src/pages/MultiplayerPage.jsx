import { Route, Routes } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import Lobby from '../components/Multiplayer/Lobby.jsx';
import Room from '../components/Multiplayer/Room.jsx';

const LobbyPage = () => {
  useDocumentTitle('Lobby - CDB');
  return <Lobby />;
};

// Behind PrivateRoute, so the user is always signed in here. The room sets its own title.
const MultiplayerPage = () => (
  <Routes>
    <Route index element={<LobbyPage />} />
    <Route path=":roomId" element={<Room />} />
  </Routes>
);

export default MultiplayerPage;
