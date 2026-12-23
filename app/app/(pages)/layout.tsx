// The usual page of the app: some space around it, and the disclaimer at the end.
export default function PagesLayout({ children }: LayoutProps<"/app">) {
  return (
    <>
      <main id="main" className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-8 sm:px-6 sm:py-10 print:p-0">
        {children}
      </main>
      <footer className="px-4 py-5 text-xs text-faint sm:px-6">Educational project. Not investment advice.</footer>
    </>
  );
}
