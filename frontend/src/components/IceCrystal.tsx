import "./IceCrystal.css";

type IceCrystalProps = {
  className?: string;
};

export default function IceCrystal({ className = "" }: IceCrystalProps) {
  return (
    <span className={`ice-crystal ${className}`} aria-hidden="true">
      <i className="ice-crystal__facet ice-crystal__facet--left" />
      <i className="ice-crystal__facet ice-crystal__facet--right" />
      <span className="ice-crystal__eyes"><i /><i /></span>
      <span className="ice-crystal__mouth" />
    </span>
  );
}
