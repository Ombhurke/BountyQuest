// src/components/EmptyState.jsx

export default function EmptyState({ publicKey, onCreateClick }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center animate-fadeIn">
      <div className="mb-6 text-6xl animate-float">🏴‍☠️</div>
      <h3 className="text-xl font-bold text-white">No bounties yet</h3>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        {publicKey
          ? 'Be the first to post a bounty and reward someone for completing a micro-task!'
          : 'Connect your Freighter wallet to start posting and claiming bounties.'}
      </p>
      {publicKey && (
        <button
          onClick={onCreateClick}
          className="mt-6 rounded-lg bg-gradient-to-r from-cyber-500 to-neon-500 px-6 py-2.5 text-sm font-bold text-white shadow-cyber-glow transition-all hover:from-cyber-400 hover:to-neon-400 hover:shadow-lg"
        >
          ⚡ Post First Bounty
        </button>
      )}
    </div>
  )
}
