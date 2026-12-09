import { SafeArea, SurfaceFrame } from '@zyncdin/ui'
import { Header } from '@/components/Header'
import { SweeperApp } from '@/components/SweeperApp'

export default function HomePage() {
  return (
    <SurfaceFrame
      header={<Header />}
      className="mx-auto w-full max-w-[430px] bg-background sm:border-x sm:border-border"
    >
      <SafeArea edges={['start', 'end']} className="flex-1 px-4 pt-4 pb-36">
        <SweeperApp />
      </SafeArea>
    </SurfaceFrame>
  )
}
