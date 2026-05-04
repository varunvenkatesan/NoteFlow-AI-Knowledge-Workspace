import { render, screen } from '@testing-library/react';

jest.mock('react-router-dom', () => {
  const React = require('react');

  return {
    Navigate: ({ to }) => <div data-testid="navigate">{to}</div>,
    Route: ({ element }) => element,
    Routes: ({ children }) => {
      const routes = React.Children.toArray(children);
      return <>{routes[0] || null}</>;
    },
  };
}, { virtual: true });

jest.mock('./contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
  }),
}));

jest.mock('./pages/LandingPage', () => () => <div>Landing page</div>);
jest.mock('./pages/LoginPage', () => () => <div>Login page</div>);
jest.mock('./pages/SignupPage', () => () => <div>Signup page</div>);
jest.mock('./pages/DashboardPage', () => () => <div>Dashboard page</div>);
jest.mock('./pages/WorkspacePage', () => () => <div>Workspace page</div>);
jest.mock('./pages/SettingsPage', () => () => <div>Settings page</div>);
jest.mock('./pages/ProfilePage', () => () => <div>Profile page</div>);

import App from './App';

test('renders the public landing page at the home route when signed out', () => {
  render(<App />);
  expect(screen.getByText('Landing page')).toBeInTheDocument();
});
