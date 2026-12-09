import { ImageResponse } from 'next/og'

export async function GET() {
  return new ImageResponse(
    <div
      style={{
        width: '1200px',
        height: '800px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '76px',
        backgroundColor: '#120F1D',
        backgroundImage:
          'radial-gradient(circle at 80% 15%, rgba(138, 99, 210, 0.38), transparent 52%), radial-gradient(circle at 18% 88%, rgba(59, 130, 246, 0.2), transparent 45%)',
        color: '#F7F6FC',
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
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #8A63D2 0%, #6D3DF5 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: '34px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: '#F7F6FC',
            }}
          >
            zSweep
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 22px',
            borderRadius: '9999px',
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(167,139,250,0.28)',
            color: '#D8CCF8',
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          FARCASTER · BASE
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        <div
          style={{
            display: 'flex',
            fontSize: '76px',
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            color: '#F7F6FC',
          }}
        >
          Clean your Base dust in one tap.
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: '32px',
            fontWeight: 400,
            color: '#ABA3C7',
            maxWidth: '880px',
            lineHeight: 1.4,
          }}
        >
          Batch up to 15 leftover ERC-20 tokens into ETH or USDC. Zero custody, honeypots
          auto-skipped.
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: '14px', fontSize: '22px' }}>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#1B162A',
              border: '1px solid rgba(167,139,250,0.2)',
              color: '#E9E3FA',
            }}
          >
            Zero Custody
          </div>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#1B162A',
              border: '1px solid rgba(167,139,250,0.2)',
              color: '#34D399',
            }}
          >
            1-Tap EIP-5792
          </div>
          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              borderRadius: '9999px',
              backgroundColor: '#1B162A',
              border: '1px solid rgba(167,139,250,0.2)',
              color: '#E9E3FA',
            }}
          >
            1.5% Fee
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            padding: '18px 36px',
            borderRadius: '20px',
            background: 'linear-gradient(135deg, #8A63D2 0%, #6D3DF5 100%)',
            color: '#FFFFFF',
            fontSize: '24px',
            fontWeight: 700,
          }}
        >
          Sweep now →
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 800,
    },
  )
}
