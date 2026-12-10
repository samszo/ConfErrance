/*  This is a basic attempt to use d3 to process transitional slides from SVG files (i.e. Inkscape)
    The main objective here was to keep everything as simple as possible
        
    To create a slide, simply create a rectangle in inkscape where you set the object ID to "slide_" + a number
    This number can be either integer or float, so "slide_1","slide_2" and "slide_3.56" all work.
    
    The script sorts the slide-numbers and transitions between slides based on the final sorted order.  
    
    It is easy to add slides into a pre-existing ordering, simply by chosing a floating number in the middle of the two
    Example: If we want to add slide between "slide_2" and "slide_3" we simply add a rectancle called "slide_2.5"
    
    Keyboard definitions:
        Right arrow:    next slide
        Left arrow:     previous slide
        Home:           first slide
        End:            last slide
   
    Please be aware that you need to remove any layer transition is the svg file (or put the layer transition to 0,0)
    
    Each slide has a scale_x and scale_y functions that have pre-set range to the slide boundaries and a default
    domain of [0,1000], allowing the user to position objects easily onto each slide.
    
    
    ziggy.jonsson.nyc@gmail.com
*/
  
var son, pSon, slides={}, svg,
    slide = 0,
    delay = delay ? delay : 5000,
	fct={};

function svg_slides(s,delay,outFct) {
	fct=outFct;
	svg = s;
	//style du body
	d3.select("body")
		.style("margin",0);
	
	//AJOUT du navigateur
	var nav = d3.select("body").append("div")
    		.attr("id",'navig')
    		.style("position",'absolute')
    		.style("left",'10px')
    		.style("bottom",'0px');
	
	nav.append("label")
    			.attr("for",'numSlide')
    			.text("Diapo = ")
	    		.append("span")
	    			.attr("id",'numSlide-value')
	    			.text("...");
	nav.append("input")
		.attr("id",'numSlide')
		.attr("type",'range')
		.attr("max",'10')
		.attr("min",'0')
		.attr("value",'1')
		.attr("step",'1')
		.on("input", function() {
	    	changeImage(this.value);	
		});
	nav.append("span")
		.text("38")
		.attr("id",'numSlide-max');
	//ajoute le lecteur de son
	son = d3.select("body").append("div")
		.attr("id",'divSon')
		.style("position",'absolute')
		.style("left",(window.innerWidth/2)+'px')
		.style("bottom",(window.innerHeight/2)+'px')
		.style('display','none')
		.style('border-style','solid');
	son.append("div")
		.text("FERMER")
		.style("text-align",'center')
		.style("cursor", "pointer")
		.style("background-color","white")
		.on("click",function(d){
				son.style('display','none');
				document.getElementById('playerSon').pause();
			})
	pSon = son.append("audio")
			.attr("id",'playerSon')
			.attr("autoplay",false)	
			.attr("controls",true);

			svg.attr("preserveAspectRatio","xMidYMid meet");
			svg.attr("width",window.innerWidth);
			svg.attr("height",window.innerHeight-10);

    rects = [];
    svg.selectAll("rect").each(function(d,i){
        let id = this.id;
        if (id.slice(0,6)=='slide_') { 
            console.log(id);
            slides[id.slice(6)]=this;
            //rects[i].scale_x = d3.scaleLinear().range([this.x.baseVal.value,this.x.baseVal.value+this.width.baseVal.value]).domain([0,1000]);
            //rects[i].scale_y = d3.scaleLinear().range([this.y.baseVal.value,this.y.baseVal.value+this.height.baseVal.value]).domain([0,1000]);
        }

    });
    keys = Object.keys(slides).sort();
    slides.keys = keys;
    
    //ajoute un curseur sur les images avec un onclick
    var imgs = svg.selectAll("image")
    	.on("mouseover",function() {
	        if(this.getAttribute("onclick"))d3.select(this).style("cursor", "pointer");
	      })
	    .on("mouseout",function() {
	    	  if(this.getAttribute("onclick"))d3.select(this).style("cursor", "default");
	      });    		
    //ajoute un curseur sur les textes avec un onclick
    svg.selectAll("text")
    	.on("mouseover",function() {
	        if(this.getAttribute("onclick"))d3.select(this).style("cursor", "pointer");
	      })
	    .on("mouseout",function() {
	    	  if(this.getAttribute("onclick"))d3.select(this).style("cursor", "default");
	      });    		
    //ajoute un curseur sur les g avec un onclick
    svg.selectAll("g")
    	.on("mouseover",function() {
	        if(this.getAttribute("onclick"))d3.select(this).style("cursor", "pointer");
	      })
	    .on("mouseout",function() {
	    	  if(this.getAttribute("onclick"))d3.select(this).style("cursor", "default");
	      });    		
    
    //cache les éléments à cacher
    var gs = svg.selectAll(".cache").style("visibility", "hidden");
    //affiche les rideaux
	svg.selectAll(".rideau").style("fill-opacity", 1);
    
 
    //met à jour le navigateur d'image s'il existe
	d3.select("#numSlide")
    			.attr("max",keys.length-1);
	d3.select("#numSlide-max")
		.text(keys.length-1);
    
    d3.select("body").on("touchmove", function() { if(slide<keys.length-1) {slide++; console.log(slide);}});

    d3.select(window).on("keydown", function(e) {
		//console.log(slide+" : "+keys[slide]);
    	
        switch (e.keyCode) {
          case 37: {if (slide>0) {
        	  slide=slide-1; 
        	  console.log(slide);
        	  next_slide()};
        	  break}
          case 39: {
        	  if(slide<keys.length-1) {
        		  slide++; 
        		  next_slide()
        	  };
        	  break}
          case 36: {
        	  slide = 0;
        	  next_slide();
        	  break}
          case 35: {
        	  slide = keys.length -1; 
        	  next_slide();
        	  break}
        }
        
     });

    // Start with the first slide
    next_slide();
	changeImage(0);

    return slides
}

function next_slide()  {
	console.log(slide+" : "+keys[slide]);		

	//récupère l'élément pour gérer les attributes de navigation
	/*ATTENTION il ne faut pas un id invalide par exemple slide_1.2 au lieu de slide_1_2
	let rct = d3.select('#'+slides[keys[slide]].id);
	if(rct.attr('iframe')){
		showWebPage(rct.attr('iframe'));
	}
	*/
    svg.transition().duration(delay).attr("viewBox",slides[keys[slide]].x.baseVal.value+" "+slides[keys[slide]].y.baseVal.value+" "+slides[keys[slide]].width.baseVal.value+" "+slides[keys[slide]].height.baseVal.value);
    changeNavig(slide);
}
function animation(e,t){
	if(fct.animation)fct.animation(e,t);
}
function showWebPage(url){
	console.log(url);
	if(fct.showWebPage){
		fct.showWebPage(url);
	}else{
		document.getElementById("ifDiag").setAttribute("src",url);
		var u = document.getElementById("ifURL");
		u.setAttribute("href",url);
		u.innerHTML=url;
		diagIframe.showModal();		
	}
}

function changeImage(numIma){
   	// adjust the range text
	if(svg){
		slide = numIma;	
		next_slide();
	}
}

function changeNavig(numIma){
   	// adjust the range text
   	//console.log(numIma+" "+slide);
	d3.select("#numSlide-value").text(numIma);
	d3.select("#numSlide").property("value", numIma); 	
}

function showCache(id){
	d3.select("#"+id).style("visibility", "visible");	
}

function cache(id){
	d3.select("#"+id).style("visibility", "hidden");	
}

// encadre un élément du SVG d'un rectangle vert (ex. onclick="encadre(this)") ; decadre(this) le retire
// (accepte aussi l'id de l'élément). Les cadres sont dans un groupe ajouté à la fin du SVG, au-dessus du reste.
function encadre(el){
	el = typeof el === "string" ? document.getElementById(el) : el;
	if (!el || typeof el.getBBox !== "function" || !svg || el.__encadre) return;
	var root = svg.node(), b, m;
	try {
		b = el.getBBox();
		// passage des coordonnées de l'élément à celles du SVG (transformations des groupes parents comprises)
		m = root.getScreenCTM().inverse().multiply(el.getScreenCTM());
	} catch (e) { return; }
	var ns = "http://www.w3.org/2000/svg", g = root.querySelector("g.encadre-vert");
	if (!g) {
		g = document.createElementNS(ns, "g");
		g.setAttribute("class", "encadre-vert");
		g.setAttribute("pointer-events", "none");
		root.appendChild(g);
	}
	var pad = Math.max(b.width, b.height) * 0.03, r = document.createElementNS(ns, "rect");
	r.setAttribute("class", "encadre-vert");
	r.setAttribute("x", b.x - pad);
	r.setAttribute("y", b.y - pad);
	r.setAttribute("width", b.width + 2 * pad);
	r.setAttribute("height", b.height + 2 * pad);
	r.setAttribute("rx", pad);
	r.setAttribute("transform", "matrix(" + [m.a, m.b, m.c, m.d, m.e, m.f].join(" ") + ")");
	r.setAttribute("fill", "none");
	r.setAttribute("stroke", "#00b050");
	r.setAttribute("stroke-width", "4");
	// épaisseur constante quel que soit le zoom de la vue
	r.setAttribute("vector-effect", "non-scaling-stroke");
	g.appendChild(r);
	el.__encadre = r;
}
function decadre(el){
	el = typeof el === "string" ? document.getElementById(el) : el;
	if (!el || !el.__encadre) return;
	el.__encadre.remove();
	delete el.__encadre;
}

/* https://developers.google.com/youtube/iframe_api_reference?hl=fr
// 2. This code loads the IFrame Player API code asynchronously.
var tag = document.createElement('script');

tag.src = "https://www.youtube.com/iframe_api";
var firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
*/
// 3. This function creates an <iframe> (and YouTube player)
//    after the API code downloads.
var player;
function onYouTubeIframeAPIReady() {
 /* 
 player = new YT.Player('player', {
    height: '360',
    width: '640',
    videoId: 'M7lc1UVf-VE',
    events: {
      'onReady': onPlayerReady,
      'onStateChange': onPlayerStateChange
    }
  });
  */
}

// 4. The API will call this function when the video player is ready.
function onPlayerReady(event) {
  event.target.playVideo();
}

// 5. The API calls this function when the player's state changes.
//    The function indicates that when playing a video (state=1),
//    the player should play for six seconds and then stop.
var done = false;
function onPlayerStateChange(event) {
  if (event.data == YT.PlayerState.PLAYING && !done) {
    setTimeout(stopVideo, 6000);
    done = true;
  }
}
function stopVideo() {
  player.stopVideo();
}
function playYoutube(idVideo){
	//affiche l'url dans un iframe
	var html = '	<div id="player"></div>';
    w2popup.open({
        width: 500,
        height: 300,
        body:html,
        title: 'Vidéo YouTube',
        showClose: true,
        onOpen  : function (event) {
            event.onComplete = function () {
                	w2popup.max();
                	  player = new YT.Player('player', {
                		    height: '100%',
                		    width: '100%',
                		    videoId: idVideo,
                		    events: {
                		      'onReady': onPlayerReady,
                		      'onStateChange': onPlayerStateChange
                		    }
                		  });
                	
            };
        },	        
    });			
}
function playSon(url){
	son.style('display','block');
	pSon.attr('autoplay',true)
		.attr("src",url);	
}

function getParamUrl(param) {
	var vars = {};
	window.location.href.replace( location.hash, '' ).replace( 
		/[?&]+([^=&]+)=?([^&]*)?/gi, // regexp
		function( m, key, value ) { // callback
			vars[key] = value !== undefined ? value : '';
		}
	);

	if ( param ) {
		return vars[param] ? vars[param] : null;	
	}
	return vars;
}
// pont avec le lecteur chaoticumSeminario quand la présentation est affichée dans un iframe
// (signale la navigation pour l'enregistrement de la séance, applique les commandes du rejeu)
(function () {
	if (window.parent === window) return;
	var me = document.currentScript, b = document.createElement("script");
	b.src = (me && me.src ? me.src.replace(/[^\/]*$/, "") : "../js/") + "chaoticum_bridge.js";
	document.head.appendChild(b);
})();
