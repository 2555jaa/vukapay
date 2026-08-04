function CurrencySelector({ name, value, onChange, className }) {
  return (
    <select
      name={name}
      value={value}
      onChange={onChange}
      className={className || "rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none ring-0 transition focus:border-[#129c8f]"}
    >
      <option value="TZS">TZS - Tanzanian Shilling</option>
      <option value="KES">KES - Kenyan Shilling</option>
      <option value="UGX">UGX - Ugandan Shilling</option>
      <option value="RWF">RWF - Rwandan Franc</option>
    </select>
  );
}

export default CurrencySelector;