import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Unit } from '../../types';
import { generateId } from '../../utils/formatters';
import { Check, AlertCircle } from 'lucide-react';

interface CreateUnitFormProps {
  initialUnit?: Unit | null;
  onSuccess?: (createdId: string, createdName: string, type: 'unit') => void;
  onCancel: () => void;
}

export const CreateUnitForm: React.FC<CreateUnitFormProps> = ({
  initialUnit,
  onSuccess,
  onCancel
}) => {
  const { units, saveUnit } = useApp();
  const simpleUnits = units.filter(u => !u.isCompound);

  const [unitType, setUnitType] = useState<'Simple' | 'Compound'>(
    initialUnit?.isCompound ? 'Compound' : 'Simple'
  );
  const [symbol, setSymbol] = useState(initialUnit?.symbol || '');
  const [name, setName] = useState(initialUnit?.name || '');
  const [formalName, setFormalName] = useState(initialUnit?.formalName || '');
  const [decimalPlaces, setDecimalPlaces] = useState<number>(initialUnit?.decimalPlaces || 0);

  // Compound fields
  const [firstUnitId, setFirstUnitId] = useState<string>(
    initialUnit?.firstUnitId || simpleUnits[0]?.id || ''
  );
  const [conversionFactor, setConversionFactor] = useState<string>(
    initialUnit?.conversionFactor ? String(initialUnit.conversionFactor) : '12'
  );
  const [secondUnitId, setSecondUnitId] = useState<string>(
    initialUnit?.secondUnitId || (simpleUnits[1]?.id || simpleUnits[0]?.id || '')
  );

  const [error, setError] = useState<string | null>(null);

  const handleFirstUnitChange = (id: string) => {
    setFirstUnitId(id);
    const u1 = simpleUnits.find(u => u.id === id);
    const u2 = simpleUnits.find(u => u.id === secondUnitId);
    if (u1 && u2 && conversionFactor) {
      setSymbol(`${u1.symbol} of ${conversionFactor} ${u2.symbol}`);
      setName(`${u1.name} of ${conversionFactor} ${u2.name}`);
    }
  };

  const handleSecondUnitChange = (id: string) => {
    setSecondUnitId(id);
    const u1 = simpleUnits.find(u => u.id === firstUnitId);
    const u2 = simpleUnits.find(u => u.id === id);
    if (u1 && u2 && conversionFactor) {
      setSymbol(`${u1.symbol} of ${conversionFactor} ${u2.symbol}`);
      setName(`${u1.name} of ${conversionFactor} ${u2.name}`);
    }
  };

  const handleFactorChange = (val: string) => {
    setConversionFactor(val);
    const u1 = simpleUnits.find(u => u.id === firstUnitId);
    const u2 = simpleUnits.find(u => u.id === secondUnitId);
    if (u1 && u2 && val) {
      setSymbol(`${u1.symbol} of ${val} ${u2.symbol}`);
      setName(`${u1.name} of ${val} ${u2.name}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isCompound = unitType === 'Compound';
    let finalSymbol = symbol.trim();
    let finalName = name.trim();

    if (isCompound) {
      if (!firstUnitId || !secondUnitId) {
        setError('Please select both First Unit and Second Unit for compound unit.');
        return;
      }
      if (firstUnitId === secondUnitId) {
        setError('First unit and Second unit cannot be the same.');
        return;
      }
      const factor = parseInt(conversionFactor, 10);
      if (isNaN(factor) || factor <= 1) {
        setError('Conversion factor must be an integer greater than 1.');
        return;
      }

      const u1 = simpleUnits.find(u => u.id === firstUnitId);
      const u2 = simpleUnits.find(u => u.id === secondUnitId);
      if (!finalSymbol && u1 && u2) {
        finalSymbol = `${u1.symbol} of ${factor} ${u2.symbol}`;
      }
      if (!finalName && u1 && u2) {
        finalName = `${u1.name} of ${factor} ${u2.name}`;
      }
    } else {
      if (!finalSymbol || !finalName) {
        setError('Symbol and Formal Name are required.');
        return;
      }
    }

    try {
      const unitData: Unit = {
        id: initialUnit?.id || generateId('unit'),
        symbol: finalSymbol,
        name: finalName,
        formalName: formalName.trim() || finalName,
        decimalPlaces: isCompound ? 0 : decimalPlaces,
        isCompound,
        firstUnitId: isCompound ? firstUnitId : null,
        conversionFactor: isCompound ? parseInt(conversionFactor, 10) : 1,
        secondUnitId: isCompound ? secondUnitId : null
      };

      await saveUnit(unitData);
      if (onSuccess) onSuccess(unitData.id, unitData.symbol, 'unit');
    } catch (err: any) {
      setError(err?.message || 'Failed to save unit.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-2.5 bg-rose-950/80 border border-rose-500 rounded text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Type Toggle */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Unit Type
        </label>
        <div className="flex bg-[#0B1A2C] p-1 rounded border border-[#2C4F76]">
          <button
            type="button"
            onClick={() => setUnitType('Simple')}
            className={`flex-1 py-1.5 rounded text-xs font-bold transition ${
              unitType === 'Simple' ? 'bg-[#F7B500] text-slate-950 shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            Simple (e.g. Nos, Kg, Pcs)
          </button>
          <button
            type="button"
            onClick={() => setUnitType('Compound')}
            className={`flex-1 py-1.5 rounded text-xs font-bold transition ${
              unitType === 'Compound' ? 'bg-[#F7B500] text-slate-950 shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            Compound (e.g. 1 Box = 12 Nos)
          </button>
        </div>
      </div>

      {unitType === 'Compound' ? (
        <div className="p-3 bg-[#091524] rounded-lg border border-[#1E3B5C] space-y-3">
          <p className="text-xs text-amber-300 font-mono font-semibold">
            Compound Unit Definition (1 First Unit = Factor * Second Unit)
          </p>
          <div className="grid grid-cols-3 gap-2 items-center">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">First Unit</label>
              <select
                value={firstUnitId}
                onChange={(e) => handleFirstUnitChange(e.target.value)}
                className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-xs text-white focus:outline-none"
              >
                {simpleUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.symbol} ({u.name})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Conversion of</label>
              <input
                type="number"
                min="2"
                value={conversionFactor}
                onChange={(e) => handleFactorChange(e.target.value)}
                placeholder="12"
                className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-xs font-mono font-bold text-amber-300 text-center focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Second Unit</label>
              <select
                value={secondUnitId}
                onChange={(e) => handleSecondUnitChange(e.target.value)}
                className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-xs text-white focus:outline-none"
              >
                {simpleUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.symbol} ({u.name})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Compound Symbol</label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="e.g. Box of 12 Nos"
              className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">Symbol *</label>
              <input
                type="text"
                required
                autoFocus
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="e.g. Pcs, Kg, Mtr"
                className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Formal Name *</label>
              <input
                type="text"
                required
                value={formalName}
                onChange={(e) => {
                  setFormalName(e.target.value);
                  if (!name) setName(e.target.value);
                }}
                placeholder="e.g. PIECES, KILOGRAMS"
                className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Number of Decimal Places (0 - 4)</label>
            <input
              type="number"
              min="0"
              max="4"
              value={decimalPlaces}
              onChange={(e) => setDecimalPlaces(parseInt(e.target.value, 10) || 0)}
              className="w-32 bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex justify-end space-x-2 pt-3 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{initialUnit ? 'Update Unit' : 'Save Unit'}</span>
        </button>
      </div>
    </form>
  );
};
