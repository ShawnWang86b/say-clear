export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-primary/5 to-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">讲清楚</h1>
          <p className="mt-1 text-sm text-muted-foreground">SayClear</p>
        </div>
        {children}
      </div>
    </div>
  )
}
