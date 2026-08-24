//
// (C) Copyright 2022-2024 Jason D. McCormick
// Distributed under the terms of the MIT License available
// at https://raw.githubusercontent.com/jxmx/rf-exp-assess/main/LICENSE
//

// All load hooks
window.addEventListener("load", function(){
    var fileName = location.href.split("/").slice(-1)[0];

    // calculate the form if we're on the display page
    if( fileName == "5.html" || fileName == "print.html"){
        runOETCalc();
    }

    // print the print page
    if( fileName == "print.html"){
        window.print();
    }
});

var postPrint = false;

window.addEventListener("beforeprint", function(){
    var fileName = location.href.split("/").slice(-1);
    if( fileName == "5.html"){
        document.getElementById("mainbody").style.display = "none";
        document.getElementById("not-printable").style.display = "contents";
    }
});

window.addEventListener("afterprint", function(){
    var fileName = location.href.split("/").slice(-1);    
    if( fileName == "5.html"){
        document.getElementById("mainbody").style.display = "contents";
        document.getElementById("not-printable").style.display = "none";
    }
    if( fileName == "print.html"){
        postPrint = true;
    }
});

window.addEventListener("focus", function(){
    var fileName = location.href.split("/").slice(-1); 

    if( fileName == "print.html" && postPrint){
        window.location = "5.html"
    }
});

// Nav intercepts to persist state before moving between steps.
//
// Field-level validity (the is-valid/is-invalid classes) is only ever
// live feedback here - it does not gate Next or Back. Whatever is in the
// form is saved and the user is free to move to any step in either
// direction. The one hard validation gate is on arrival at the results
// step (see runOETCalc()/O.validateGuided() in rfecalc.js), which checks
// every field across all steps from scratch.
function nextClick(nextpg){
	saveOET65State();
	window.location = nextpg + ".html";
}

function backClick(backpg){
	saveOET65State();
	window.location = backpg + ".html";
}

function restartClick(){
	localStorage.removeItem("OET65");
    window.location = "index.html";
}
