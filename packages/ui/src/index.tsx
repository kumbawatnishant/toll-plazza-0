import React from 'react'

export function Button({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #ccc' }}>
      {children}
    </button>
  )
}

export default Button
