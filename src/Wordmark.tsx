// Outlined letters keep the two anchor points independent of installed fonts.
export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 236 118" role="img" aria-label="evia." focusable="false">
      <g fill="none" strokeWidth="1.25">
        <path stroke="#aec5df" d="M43 32 82 10 132 30 176 7 212 37 225 104" />
        <path stroke="#87abc9" d="M132 30 212 37" />
        <path stroke="#80bdb9" d="M82 10 100 39 132 30" />
      </g>
      <g fill="#6a93c1">
        <circle cx="43" cy="32" r="3.4" />
        <circle cx="100" cy="39" r="3" />
        <circle cx="212" cy="37" r="4.6" />
      </g>
      <g fill="#51a79f">
        <circle cx="82" cy="10" r="4.5" />
        <circle cx="176" cy="7" r="4" />
      </g>
      <g fill="currentColor" fillRule="evenodd">
        <path d="M61 85H17c1 11 7 17 17 17 7 0 12-3 14-8l13 3c-4 11-14 17-28 17C14 114 2 101 2 81c0-19 12-33 30-33 19 0 29 14 29 32zm-44-10h30c-1-9-6-15-15-15-8 0-14 6-15 15Z" />
        <path d="M60 50h16l15 46 15-46h16l-23 62H82Z" />
        <path d="M124.5 50h15v62h-15Z" />
        <path d="M150 67c3-12 13-19 28-19 17 0 27 8 27 24v40h-14v-8c-4 7-11 10-20 10-13 0-22-7-22-19 0-13 9-18 24-20l17-2v-2c0-7-4-11-12-11-7 0-12 3-14 9zm40 16-14 2c-8 1-12 4-12 9 0 6 4 9 11 9 9 0 15-6 15-14Z" />
        <circle cx="132" cy="30" r="8.5" />
        <circle cx="225" cy="104" r="8.5" />
      </g>
    </svg>
  )
}
