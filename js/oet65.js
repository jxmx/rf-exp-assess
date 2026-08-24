//
// Copyright (C) 2021-2024 Jason D. McCormick
// Distributed under the terms of the MIT License available
// at https://raw.githubusercontent.com/jxmx/rf-exp-assess/main/LICENSE
//
//
// oet65.js - Implement the calculations of RF exposure based on FCC
// Note all references are based on OET65 Edition 97-01
// found at https://transition.fcc.gov/Bureaus/Engineering_Technology/Documents/bulletins/oet65/oet65.pdf
//

// This script depends on the certain functions that are not implemented in older
// browsers, notably private class fields

// Some general support functions
// All load hooks
// Current time is always useful
function currentTimestamp() {
	function pad(n) { return n<10 ? '0'+n : n }
	var d = new Date();
	return d.getUTCFullYear()+'-'
		 + pad(d.getUTCMonth()+1)+'-'
		 + pad(d.getUTCDate())+' '
		 + pad(d.getUTCHours())+':'
		 + pad(d.getUTCMinutes())+':'
		 + pad(d.getUTCSeconds())+' ';
};

window.addEventListener("load", function(){
	var now = currentTimestamp();
	$("#x-timestamp").text(now + " UTC");
});

// Power Density table lookups from OET 65 Appendix A Table 1 for MPE
// For a given frequency in MHz, return the power density in mW/cm^2
function getPwrDensityControlled(f) {
	if( f < 0.3){
		console.log("getPwrDensityControlled(f): Frequency provided out of range");
		return false;
	} else if(f < 3 ){
		return 100
	} else if(f < 30){
		return 900 / Math.pow(f,2);
	} else if(f < 300){
		return 1;
	} else if(f < 1500){
		return f / 300;
	} else if(f < 100000){
		return 5;
	} else {
		console.log("getPwrDensityControlled(f): Frequency provided out of range");
		return false;
	}
}

function getPwrDensityUncontrolled(f) {
	if( f < 0.3 ){
		console.log("getPwrDensityUncontrolled(f): Frequency provided out of range");
		return false;
	} else if(f < 3){
		return 100
	} else if(f < 30){
		return 180 / Math.pow(f,2);
	} else if(f < 300){
		return 0.2;
	} else if(f < 1500){
		return f / 1500;
	} else if(f < 100000){
		return 1;
	} else {
		console.log("getPwrDensityUncontrolled(f): Frequency provided out of range");
		return false;
	}
}

// Calcuate a timeaveragepercent for modifying power
function timeAvgPercent(tx, rx, interval) {
	var cycle = tx + rx;
	var remainder = interval % cycle;;
	var txcompletecycles = Math.floor( interval / cycle) * tx; // tx minutes for complete cycles

	if (tx >= interval) {
		return 1.0; // edge case tx minutes is larger than interval minutes -- so indicate that tx was on for full interval
	} else if (cycle >= interval) {
		return (tx / interval); // edge case where 1 tx+rx cycle is larger than interval
	} else if (tx > remainder) {
		return ((txcompletecycles + remainder) / interval);
	} else {
		return ((txcompletecycles + tx) / interval);
	}
};

// dBW conversions
function W2dBW(watts){
	return (10 * Math.log10(watts)).toFixed(2);
}

function dBW2W(dBW){
	return Math.pow(10, dBW / 10).toFixed(2);
}

//
// Field-level validators.
//
// These are the single source of truth for "is this value acceptable" and are
// shared by the live per-field UI feedback (js/rfecalc.js) and the final
// readiness check below (OET65Calc.validateGuided()/validateQuick()). Keeping
// one copy of the rules means a value that displays as valid is guaranteed to
// also pass the final submission gate, and vice versa.
function isPresent(v){
	return v !== null && v !== undefined && v !== "";
}

function isValidText(v){
	return isPresent(v) && /^.+$/.test(v);
}

function isValidFreq(v){
	return isPresent(v) && v >= 0.3 && v < 100000;
}

function isValidPower(v){
	return isPresent(v) && v > 0 && v < 1500.1;
}

function isValidFeedLength(v){
	return isPresent(v) && v > 0;
}

function isValidFeedLoss(v){
	return isPresent(v) && v > 0 && v < 20;
}

function isValidGain(v){
	return isPresent(v) && v > -30 && v < 30;
}

function isValidTxTime(v){
	return isPresent(v) && v > 0 && v <= 30;
}

function isValidRxTime(v){
	return isPresent(v) && v > 0 && v <= 30;
}

function isValidDutyCycleLabel(v){
	return isPresent(v) && v !== "ZZZ";
}

//
// Object to store a single calculation

class OET65Calc{

	// schema version of the serialized payload - bump this when the shape
	// of serialize()/deserialize() changes so old, incompatible localStorage
	// data is discarded instead of misread
	static #SCHEMA_VERSION = 2;

	// elements related to data calculations
	#freq = null;		   		// frequency in MHz
	#power = null;		  		// power in W
	#erp = null;
	#udtaeirp = null;			// Uncontrolled Duty/Time Average EIRP
	#udtaeirpmw = null;
	#cdtaeirp = null;			// Controlled Duty/time Average EIRP
	#cdtaeirpmw = null;
	#gain = null;		   		// gain in log value
	#groundeffect = false;  	// calcluate using the ground effect
	#mod = 0.25;				// see the explanation in getMinDistanceControlled()
	#txtime = null;				// tx time on
	#rxtime = null;				// tx time off
	#dutycycle = null;			// duty cycle
	#dclabel = null;			// duty cycle label

	// elements related to display
	#radioname = null;			// radio name
	#feedtype = null;			// feedline type
	#feedlength = null;			// feedline length
	#feedloss = null;			// feedline loss
	#feedunit = null;			// feedline UOM
	#antennatype = null;		// antenna type

	// default constructor
	constructor(){}

	serialize(){
		const s = { "_v" : OET65Calc.#SCHEMA_VERSION ,
				"freq" : this.#freq ,
				"power" : this.#power ,
				"erp" : this.#erp ,
				"udtaeirp" : this.#udtaeirp,
				"cdtaeirp" : this.#cdtaeirp ,
				"gain" : this.#gain ,
				"groundeffect" : this.#groundeffect ,
				"mod" : this.#mod ,
				"txtime" : this.#txtime ,
				"rxtime" : this.#rxtime ,
				"dutycycle" : this.#dutycycle ,
				"dclabel" : this.#dclabel ,
				"radioname" : this.#radioname ,
				"feedtype" : this.#feedtype ,
				"feedlength" : this.#feedlength ,
				"feedloss" : this.#feedloss ,
				"feedunit" : this.#feedunit ,
				"antennatype" : this.#antennatype };
		return(JSON.stringify(s));
	}

	// Restore state from a previously-serialized string. Returns true on
	// success. On any parse failure the object is left untouched and false
	// is returned so the caller can drop the corrupt data instead of crashing.
	deserialize(sj){
		let s;
		try{
			s = JSON.parse(sj);
		} catch(e){
			console.log("OET65Calc.deserialize: stored data was not valid JSON, ignoring it");
			return false;
		}
		if( s === null || typeof s !== "object" ){
			console.log("OET65Calc.deserialize: stored data was not an object, ignoring it");
			return false;
		}

		this.#freq = s.freq ?? null;
		this.#power = s.power ?? null;
		this.#erp = s.erp ?? null;
		this.#udtaeirp = s.udtaeirp ?? null;
		this.#udtaeirpmw = isPresent(s.udtaeirp) ? s.udtaeirp * 1000 : null;
		this.#cdtaeirp = s.cdtaeirp ?? null;
		this.#cdtaeirpmw = isPresent(s.cdtaeirp) ? s.cdtaeirp * 1000 : null;
		this.#gain = s.gain ?? null;
		this.#groundeffect = /^true$/i.test(s.groundeffect) || s.groundeffect === true;
		this.#mod = s.mod ?? 0.25;
		this.#txtime = s.txtime ?? null;
		this.#rxtime = s.rxtime ?? null;
		this.#dutycycle = s.dutycycle ?? null;
		this.#dclabel = s.dclabel ?? null;
		this.#radioname = s.radioname ?? null;
		this.#feedtype = s.feedtype ?? null;
		this.#feedlength = s.feedlength ?? null;
		this.#feedloss = s.feedloss ?? null;
		this.#feedunit = s.feedunit ?? null;
		this.#antennatype = s.antennatype ?? null;
		return true;
	}

	// Full validation of every field used by the guided (step 1-4) walk-through.
	// This is the single gate for "can we compute and show a report" - it is
	// re-run in full at arrival on the results step rather than trusting
	// per-page checks made on the way there.
	validateGuided(){
		const fields = {
			radioname : isValidText(this.#radioname),
			freq : isValidFreq(this.#freq),
			power : isValidPower(this.#power),
			feedtype : isValidText(this.#feedtype),
			feedlength : isValidFeedLength(this.#feedlength),
			feedloss : isValidFeedLoss(this.#feedloss),
			antennatype : isValidText(this.#antennatype),
			gain : isValidGain(this.#gain),
			dutycycle : isValidDutyCycleLabel(this.#dclabel),
			txtime : isValidTxTime(this.#txtime),
			rxtime : isValidRxTime(this.#rxtime)
		};
		const invalid = Object.keys(fields).filter(function(k){ return !fields[k]; });
		return { valid : invalid.length === 0, fields : fields, invalid : invalid };
	}

	// Validation for the one-page quick calculator (oet65.html), which has
	// no feedline or antenna-type step.
	validateQuick(){
		const fields = {
			power : isValidPower(this.#power),
			freq : isValidFreq(this.#freq),
			gain : isValidGain(this.#gain),
			txtime : isValidTxTime(this.#txtime),
			rxtime : isValidRxTime(this.#rxtime)
		};
		const invalid = Object.keys(fields).filter(function(k){ return !fields[k]; });
		return { valid : invalid.length === 0, fields : fields, invalid : invalid };
	}

	isReadyGuided(){
		return this.validateGuided().valid;
	}

	isReadyQuick(){
		return this.validateQuick().valid;
	}

	// get and set freq
	setFreq(f){ this.#freq = f; }
	getFreq(){ return this.#freq; }

	// get and set power
	setPower(p){ this.#power = p; }
	getPower(){ return this.#power; }
	getPowerMW(){ return isPresent(this.#power) ? parseFloat(this.#power) * 1000 : null; }
	setERP(p){ this.#erp = parseFloat(p); }
	getERP(){ return this.#erp; }
	setUncontrolledDTAEIRP(p){
		this.#udtaeirp = parseFloat(p);
		this.#udtaeirpmw = this.#udtaeirp * 1000;
	}
	getUncontrolledDTAEIRP(){ return this.#udtaeirp; }
	setControlledDTAEIRP(p){
		this.#cdtaeirp = parseFloat(p);
		this.#cdtaeirpmw = this.#cdtaeirp * 1000;
	}
	getControlledDTAEIRP(){ return this.#cdtaeirp; }
	setGain(dbi){ this.#gain = dbi; }
	getGainVal(){ return this.#gain; }
	getGainCalcDBI(){ return Math.pow(10, (parseFloat(this.#gain)/10)); }

	// turn ground effect on and off - this is more fun than sets
	groundEffectOn(){
		this.#groundeffect = true;
		this.#mod = 0.64;
	}
	groundEffectOff(){
		this.#groundeffect = false;
		this.#mod = 0.25;
	}
	getGroundEffect(){ return this.#groundeffect; }
	setGroundEffect(value){ this.#groundeffect = /^true$/i.test(value) || value === true; }
	getRadioName() { return this.#radioname; }
	setRadioName(value) { this.#radioname = value; }
	getFeedType() { return this.#feedtype; }
	setFeedType(value) { this.#feedtype = value; }
	getFeedLength() { return this.#feedlength; }
	setFeedLength(value) { this.#feedlength = value; }
	getFeedLoss() { return this.#feedloss; }
	setFeedLoss(value) { this.#feedloss = value; }
	getFeedUnit() { return this.#feedunit; }
	setFeedUnit(value) { this.#feedunit = value; }
	getAntennaType() { return this.#antennatype; }
	setAntennaType(value) { this.#antennatype = value; }
	getTxTime(){ return this.#txtime; }
	setTxTime(value){ this.#txtime = value; }
	getRxTime(){ return this.#rxtime; }
	setRxTime(value){ this.#rxtime = value; }
	getDutyCycle() { return this.#dutycycle; }
	setDutyCycle(value){ this.#dutycycle = parseFloat(value); }
	getDutyCycleLabel(){ return this.#dclabel; }
	setDutyCycleLabel(value){ this.#dclabel = value; }

	// Calculation Functions

	// Return the minimum distance for controlled exposure in meters
	//
	// For the normal case, changing OET65 Function 4 to solve for R rather than S
	//	  R = Sqrt(  ( Pwr * Gain ) / ( 4 * Pi * S  ) )
	//
	// For the ground effect case, use OET65 Function 6 to solve for R with the EPA value of 1.6
	//	  R = Sqrt(  ( 1.6^2 * Pwr * Gain ) / ( 4 * Pi * S ) )
	//
	// Programagically these can collapse into a single Power * Gain modifier value
	//	  R = Sqrt(  ( Mod * Pwr * Gain) / ( Pi & S) )
	// where Mod is 0.25 in the non-ground-effect state (the 1/4 above) or 0.64 (1.6^2 / 4 above)
	//
	getMinDistanceControlled(){
		var S = getPwrDensityControlled(this.#freq);
		if(S == false){
			throw("frequency out of range");
		}
		var distCM = Math.sqrt( ( this.#mod * this.#cdtaeirpmw * this.#gain ) / ( Math.PI * S ) );
		return distCM / 100; // (cm -> m);
	}

	getMinDistanceUncontrolled(){
		var S = getPwrDensityUncontrolled(this.#freq);
		if(S == false){
			throw("frequency out of range");
		}
		var distCM = Math.sqrt( ( this.#mod * this.#udtaeirpmw * this.#gain ) / ( Math.PI * S ) );
		return distCM / 100; // (cm -> m);
	}

	getMinDistanceControlledFeet(){
		return this.getMinDistanceControlled() * 3.28084;
	}

	getMinDistanceUncontrolledFeet(){
		return this.getMinDistanceUncontrolled() * 3.28084;
	}
}
