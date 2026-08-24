//
// Copyright (C) 2021-2024 Jason D. McCormick
// Distributed under the terms of the MIT License available
// at https://raw.githubusercontent.com/jxmx/rf-exp-assess/main/LICENSE
//

// Form validators

O = new OET65Calc();

// Which wizard step (1-4) each guided-flow field belongs to. Used to route
// a user back to the right page if the final check at step 5 fails, and to
// warn a page about problems left behind on an earlier page.
var fieldStepMap = {
	radioname : 1, freq : 1, power : 1,
	feedtype : 2, feedlength : 2, feedloss : 2,
	antennatype : 3, gain : 3,
	dutycycle : 4, txtime : 4, rxtime : 4
};

// Persist the current state immediately. Called after every field edit and
// on every Back/Next click so navigating never drops in-progress data.
function saveOET65State(){
	localStorage.setItem("OET65", O.serialize());
}

// If this page is one of the guided steps (1.html-4.html) and an earlier
// step has missing/invalid data, show a non-blocking heads-up so the user
// knows before they reach the final calculation - without stopping them
// from moving around freely.
function showEarlierStepWarnings(){
	var fileName = location.href.split("/").slice(-1)[0];
	var step = parseInt(fileName, 10);
	if( isNaN(step) || step < 1 || step > 4 ){
		return;
	}

	var validation = O.validateGuided();
	if( validation.valid ){
		return;
	}

	var earlierSteps = [];
	validation.invalid.forEach(function(field){
		var fieldStep = fieldStepMap[field] || 1;
		if( fieldStep < step && earlierSteps.indexOf(fieldStep) === -1 ){
			earlierSteps.push(fieldStep);
		}
	});
	if( earlierSteps.length === 0 ){
		return;
	}
	earlierSteps.sort();

	var msg = "Step" + (earlierSteps.length > 1 ? "s " : " ") + earlierSteps.join(", ") +
		(earlierSteps.length > 1 ? " still have" : " still has") + " missing or invalid information.";
	var $banner = $('<div class="alert alert-warning d-print-none" role="alert"></div>').text(msg);
	$('.container-md').first().prepend($banner);
}

window.addEventListener("load", function(){
	if( window.localStorage.getItem("OET65")){
		var restored = O.deserialize(localStorage.getItem("OET65"));
		if( ! restored ){
			// stored data was corrupt/unreadable - drop it and start clean
			localStorage.removeItem("OET65");
			return;
		}
		$('#radioname').val(O.getRadioName()).change();
		$('#frequency').val(O.getFreq()).change();
		$('#power').val(O.getPower()).change();
		$('#feedtype').val(O.getFeedType()).change();
		$('#feedlength').val(O.getFeedLength()).change();
		if( O.getFeedUnit() !== "m" ){
			$('#feedunit').val("ft").change();
			O.setFeedUnit("ft");
		}
		$('#feedunit').removeClass("is-invalid").addClass("is-valid");
		$('#feedloss').val(O.getFeedLoss()).change();
		$('#antennatype').val(O.getAntennaType()).change();
		if( O.getGainVal() ){
			$('#antennagain').val(O.getGainVal()).change();
		} else {
			O.setGain(2.15);
			$('#antennagain').val(2.15).change();
		}
		if( parseFloat(O.getTxTime()) > 0){
			$('#txtime').val(O.getTxTime()).change();
		} else {
			$('#txtime').val(0).change();
		}
		if( parseFloat(O.getRxTime()) > 0){
			$('#rxtime').val(O.getRxTime()).change();
		} else {
			$('#rxtime').val(0).change();
		}
		$('#groundeffect').prop("checked", O.getGroundEffect());
		$('#groundeffect').removeClass("is-invalid").addClass("is-valid");
		$("#dutycycle").val(O.getDutyCycleLabel());
		if( O.getDutyCycleLabel() !== "ZZZ" ){
			$("#dutycycle").removeClass("is-invalid").addClass("is-valid");
		}
		$("#dutycyclepct").val(O.getDutyCycle() * 100).change();
	}

	showEarlierStepWarnings();
});

$('#radioname').on('change', function() {
	var input=$(this);
	O.setRadioName(input.val());
	if( isValidText(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#frequency').on('change', function() {
	var input=$(this);
	O.setFreq(input.val());
	if( isValidFreq(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#power').on('change', function() {
	var input=$(this);
	O.setPower(input.val());
	if( isValidPower(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#feedtype').on('change', function() {
	var input=$(this);
	O.setFeedType(input.val());
	if( isValidText(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#feedlength').on('change', function() {
	var input=$(this);
	O.setFeedLength(input.val());
	if( isValidFeedLength(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#feedloss').on('change', function() {
	var input=$(this);
	O.setFeedLoss(input.val());
	if( isValidFeedLoss(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#antennatype').on('change', function() {
	var input=$(this);
	O.setAntennaType(input.val());
	if( isValidText(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#antennagain').on('change', function() {
	var input=$(this);
	O.setGain(input.val());
	if( isValidGain(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#txtime').on('change', function() {
	var input=$(this);
	O.setTxTime(input.val());
	if( isValidTxTime(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#rxtime').on('change', function() {
	var input=$(this);
	O.setRxTime(input.val());
	if( isValidRxTime(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#dutycycle').on('change', function() {
	var input=$(this);
	if(input.val() !== "ZZZ"){
		O.setDutyCycle($("#dutycycle option:selected").text());
		O.setDutyCycleLabel(input.val());
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		O.setDutyCycle(null);
		O.setDutyCycleLabel(null);
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#feedunit').on('change', function() {
	var input=$(this);
	O.setFeedUnit($("#feedunit option:selected").val());
	if( isValidText(input.val()) ){
		input.removeClass("is-invalid").addClass("is-valid");
	} else {
		input.removeClass("is-valid").addClass("is-invalid");
	}
	saveOET65State();
});

$('#groundeffect').on('change', function() {
	O.setGroundEffect($('#groundeffect').prop("checked"));
	$(this).removeClass("is-invalid").addClass("is-valid");
	saveOET65State();
});

// Oneshot calculator
function runOETCalc(){

    var pwrInAnt;
    var timeavgmod;
	var isGuided = !! document.getElementById("feedloss");

	// Which form are we in? If it's the quick form, the power field is already adjusted
	// if it's the walkthrough, it's not
	if( ! isGuided ){
		pwrInAnt = O.getPower();
		console.log("pwrInAnt: precalc: " + pwrInAnt);
		// Calculate and display the ERP
		var G = parseFloat(O.getGainCalcDBI());
		var P = parseFloat(W2dBW(O.getPower()));
		var E = parseFloat(dBW2W( P + G ));
		document.getElementById("erp").value = E;
		console.log("pwrInAnt: calc: " + E);
	} else {
		var P = parseFloat(W2dBW(O.getPower()));
		var ALen = parseFloat(O.getFeedLength());
		var ALossRate = parseFloat(O.getFeedLoss());
		var ALoss = ALossRate * ( ALen / 100);
		pwrInAnt = dBW2W( P - ALoss);
		console.log("pwrInAnt: calc: " + pwrInAnt);

		// Calculate and display the ERP
        var G = parseFloat(O.getGainCalcDBI());
        document.getElementById("erp").value = dBW2W(P - ALoss + G);
	}

	// Consider ground reflection effects
	var gre = document.getElementById("groundeffect");
	if(gre.checked){
		O.groundEffectOn();
	}

	// Full, from-scratch validation - this is the one required gate before a
	// report can be produced. Field-level styling on the way here is only
	// ever advisory, so we cannot trust it; re-check everything now.
	var validation = isGuided ? O.validateGuided() : O.validateQuick();

	if( ! validation.valid ){
		if( ! isGuided ){
			// only reset the quick form
			document.getElementById("report").reset();
			alert("Not all data is entered/valid");
			return;
		}

		// Guided flow: send the user back to the earliest step that still
		// has a problem, rather than stranding them on the results page.
		var firstBadStep = validation.invalid.reduce(function(min, field){
			var fieldStep = fieldStepMap[field] || 1;
			return Math.min(min, fieldStep);
		}, 4);
		alert("Some information is missing or invalid. Taking you back to Step " + firstBadStep + " to fix it.");
		window.location = firstBadStep + ".html";
		return;
	}

    // controlled access calculation
    var timeavgmod = timeAvgPercent(
        parseFloat(O.getTxTime()),
        parseFloat(O.getRxTime()),
        6   // see OET-65 Appendix A Table 1 averaging time
        );

    O.setControlledDTAEIRP(pwrInAnt * O.getDutyCycle() * timeavgmod);
    document.getElementById("cmapd").value = getPwrDensityControlled(O.getFreq()).toFixed(2);
    document.getElementById("cmsdm").value = O.getMinDistanceControlled().toFixed(2);
    document.getElementById("cmsdf").value = O.getMinDistanceControlledFeet().toFixed(2);
    document.getElementById("csteirpavg").value = O.getControlledDTAEIRP().toFixed(1);

    // uncontrolled access calculation
    timeavgmod = timeAvgPercent(
        parseFloat(O.getTxTime()),
        parseFloat(O.getRxTime()),
        30   // see OET-65 Appendix A Table 1 averaging time
        );
    O.setUncontrolledDTAEIRP(pwrInAnt * O.getDutyCycle() * timeavgmod);
    document.getElementById("umapd").value = getPwrDensityUncontrolled(O.getFreq()).toFixed(2);
    document.getElementById("umsdm").value = O.getMinDistanceUncontrolled().toFixed(2);
    document.getElementById("umsdf").value = O.getMinDistanceUncontrolledFeet().toFixed(2);
    document.getElementById("usteirpavg").value = O.getUncontrolledDTAEIRP().toFixed(1);

	// jump back to the top of the document
	document.body.scrollTop = 0; // For Safari
	document.documentElement.scrollTop = 0; // For Chrome, Firefox, Opera

	// save the current object
	saveOET65State();
}

function clearOETCalc(){
	localStorage.removeItem("OET65");
	$("#calculator").trigger("reset");
	$("#report").trigger("reset");
}

function goPrint(){
    saveOET65State();
    window.location = "print.html";
}
