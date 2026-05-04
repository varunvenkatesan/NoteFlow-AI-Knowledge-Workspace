import Sidebar from './Sidebar';

export default function AppLayout({ children }) {
  return (
    <div className="flex h-screen w-full bg-surface text-on-surface overflow-hidden font-body">
      <Sidebar />
      <main className="flex-1 flex flex-col items-center justify-start p-3 lg:p-5 overflow-hidden">
        <div className="w-full h-full max-w-[1600px] focus-pane flex flex-col overflow-hidden border border-ghost relative">
          {children}
        </div>
      </main>
    </div>
  );
}
