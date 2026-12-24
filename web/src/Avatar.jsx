// Someone's picture: the kitten they chose, or else their initial.
export const KITTENS = 13
export const kittenUrl = (n) => `${import.meta.env.BASE_URL}cats/kitten_${n}.webp`

export default function Avatar({ name, cat, className = 'avatar' }) {
  if (cat) return <img className={`${className} kitten`} src={kittenUrl(cat)} alt="" />
  return <span className={className} aria-hidden="true">{name[0].toUpperCase()}</span>
}
