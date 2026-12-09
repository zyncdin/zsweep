import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'
import { ZSweepMarkArt } from '@/lib/brand-art'
import { parseReceiptParams } from '@/lib/receipt-params'

const ORB_COLORS = ['#A36EFD', '#1FAE5B', '#2E7CF6', '#0EA5E9', '#F97316', '#EC4899']

function colorForSymbol(sym: string, fallbackIndex: number): string {
  let hash = 0
  for (let i = 0; i < sym.length; i++) {
    hash = (hash * 31 + sym.charCodeAt(i)) | 0
  }
  return ORB_COLORS[Math.abs(hash + fallbackIndex) % ORB_COLORS.length]
}

export async function GET(request: NextRequest) {
  const receipt = parseReceiptParams(request.nextUrl.searchParams)

  if (receipt) {
    const visibleSymbols = Array.from(new Set(receipt.symbols)).slice(0, 6)
    const remaining = Math.max(0, receipt.count - visibleSymbols.length)
    const headerLabel = receipt.username
      ? `@${receipt.username}${receipt.sweepNum ? ` · SWEEP #${receipt.sweepNum.toLocaleString('en-US')}` : ' · BASE'}`
      : receipt.sweepNum
        ? `SWEEP #${receipt.sweepNum.toLocaleString('en-US')} · BASE`
        : 'CLEAN SWEEP · BASE'

    return new ImageResponse(
      <div
        style={{
          width: '1200px',
          height: '800px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '68px 76px',
          backgroundColor: '#07080d',
          backgroundImage:
            'radial-gradient(circle at 90% 8%, rgba(99, 102, 241, 0.48), transparent 55%), radial-gradient(circle at 12% 92%, rgba(16, 229, 163, 0.24), transparent 55%)',
          color: '#EEF1F7',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              fontSize: '26px',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#9BA3B8',
            }}
          >
            {headerLabel}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', borderRadius: '14px', overflow: 'hidden' }}>
              <ZSweepMarkArt size={56} background="#0A0A0A" />
            </div>
            <div style={{ display: 'flex', fontSize: '30px', fontWeight: 700, color: '#EEF1F7' }}>
              zSweep
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '20px',
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: '132px',
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: '-0.05em',
                color: '#86EFAC',
              }}
            >
              +{receipt.amountOut}
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: '56px',
                fontWeight: 800,
                color: '#BBF7D0',
              }}
            >
              {receipt.asset}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: '34px',
              fontWeight: 500,
              color: '#9BA3B8',
            }}
          >
            {receipt.usdLabel
              ? `${receipt.usdLabel} from ${receipt.count} dust ${receipt.count === 1 ? 'token' : 'tokens'}`
              : `Swept ${receipt.count} dust ${receipt.count === 1 ? 'token' : 'tokens'} in 1 tap`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {visibleSymbols.map((sym, idx) => (
              <div
                key={sym}
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '9999px',
                  marginLeft: idx === 0 ? '0px' : '-16px',
                  backgroundColor: colorForSymbol(sym, idx),
                  border: '4px solid #07080d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  fontWeight: 700,
                  color: '#FFFFFF',
                }}
              >
                {sym.slice(0, 2)}
              </div>
            ))}
            {remaining > 0 && (
              <div
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '9999px',
                  marginLeft: visibleSymbols.length === 0 ? '0px' : '-16px',
                  backgroundColor: '#171B26',
                  border: '4px solid #07080d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  fontWeight: 700,
                  color: '#9BA3B8',
                }}
              >
                +{remaining}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {receipt.topPct !== null && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '16px 28px',
                  borderRadius: '18px',
                  backgroundColor: 'rgba(251, 191, 36, 0.16)',
                  border: '2px solid rgba(251, 191, 36, 0.42)',
                  color: '#FDE68A',
                  fontSize: '26px',
                  fontWeight: 700,
                }}
              >
                Top {receipt.topPct}% today
              </div>
            )}
            <div
              style={{
                display: 'flex',
                padding: '16px 30px',
                borderRadius: '18px',
                background: 'linear-gradient(115deg, #67E8F9 0%, #3C7DE6 42%, #8B5CF6 100%)',
                color: '#05060A',
                fontSize: '26px',
                fontWeight: 800,
              }}
            >
              1-tap sweep
            </div>
          </div>
        </div>
      </div>,
      {
        width: 1200,
        height: 800,
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
        },
      },
    )
  }

  return new ImageResponse(
    <div
      style={{
        width: '1200px',
        height: '800px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '76px',
        backgroundColor: '#07080d',
        backgroundImage:
          'radial-gradient(circle at 86% 14%, rgba(99, 102, 241, 0.42), transparent 55%), radial-gradient(circle at 14% 88%, rgba(103, 232, 249, 0.2), transparent 50%)',
        color: '#EEF1F7',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <div style={{ display: 'flex', borderRadius: '16px', overflow: 'hidden' }}>
            <ZSweepMarkArt size={64} background="#0A0A0A" />
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: '38px',
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: '#EEF1F7',
            }}
          >
            zSweep
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            padding: '12px 24px',
            borderRadius: '9999px',
            backgroundColor: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(103, 232, 249, 0.28)',
            color: '#67E8F9',
            fontSize: '22px',
            fontWeight: 700,
            letterSpacing: '0.08em',
          }}
        >
          BASE · MINI APP
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          style={{
            display: 'flex',
            fontSize: '86px',
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: '-0.04em',
            color: '#EEF1F7',
          }}
        >
          1-tap dust sweeper.
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: '34px',
            fontWeight: 500,
            color: '#8B93A7',
            maxWidth: '860px',
            lineHeight: 1.35,
          }}
        >
          Batch Base dust into ETH or USDC in one tap. Zero custody, risky tokens skipped.
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: '14px', fontSize: '22px', fontWeight: 600 }}>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#10131B',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#EEF1F7',
            }}
          >
            Zero custody
          </div>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#10131B',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#5EF0A8',
            }}
          >
            Up to 15 tokens
          </div>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#10131B',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#EEF1F7',
            }}
          >
            ETH or USDC
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            padding: '18px 36px',
            borderRadius: '20px',
            background: 'linear-gradient(115deg, #67E8F9 0%, #3C7DE6 42%, #8B5CF6 100%)',
            color: '#05060A',
            fontSize: '26px',
            fontWeight: 800,
          }}
        >
          Sweep your dust →
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 800,
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    },
  )
}
