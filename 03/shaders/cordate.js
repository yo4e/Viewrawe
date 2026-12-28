// Ragged islands of yellow chlorophyll loss grow along the flow of the
// midrib and side branches. The same mask is used in transmission.
export const heart=`
    float longitudinal=clamp(craftUV.y,.0,1.);
    float depth=abs(craftUV.x);
    float widthP=pow(max(.0001,sin(3.14159265*pow(longitudinal,.618))),.858)
      *(1.+.159*sin(longitudinal*6.17));
    float levelP=depth/max(.0001,widthP);
    vec2 mm=vec2(29.*craftUV.x,75.*craftUV.y);
    vec2 localFlow=craftUV*vec2(.837,1.856)-vec2(.0,.928);
    vec4 paths=texture2D(heartField,.5+.4705*localFlow);
    float beam=paths[int(floor(serial*4.))];
    float core=smoothstep(.059,.91,beam)*.688;
    float split=beam*.83;
    float margin=smoothstep(.961,1.,levelP);
    float macula=.613*exp(-.272*dot(mm-vec2(0.,2.7),mm-vec2(0.,2.7)));
    float ridge=.071*beam+.26*exp(-.649*mm.x*mm.x)*(1.-longitudinal);
    float bladeBase=.222+.191*(1.-longitudinal);
    float coordinate=craftUV.x*vBlade.z;
    float bladeRib=.752*exp(-.23*coordinate*coordinate)*(1.-longitudinal)
      +.643*exp(-levelP*levelP*6.-longitudinal*longitudinal*44.);
    float narrow=smoothstep(.141,.842,longitudinal);
    // Side veins slant towards the tip. Use coordinates measured across
    // them, then follow a handful of differently pigmented sectors.
    vec2 flow=vec2(craftUV.x,longitudinal-depth*(.086+longitudinal*.137));
    vec2 drift=vec2(serial*6.9,age*3.76);
    vec2 crooked=vec2(sin(4.51*serial+9.*craftUV.y),cos(5.63*depth+4.3*serial));
    vec4 whorl=texture2D(glazeField,flow*vec2(.067,.118)+drift);
    vec4 pepper=texture2D(areoleField,flow*vec2(.291,.879)+drift+.153);
    flow+=.05*crooked+vec2(.184,.061)*(vec2(whorl.a,pepper.a)-.5);
    vec4 washC=texture2D(glazeField,flow*vec2(.051,.182)+drift);
    vec4 miss=texture2D(areoleField,flow*vec2(.116,.411)+drift+.149);
    vec4 pinholes=texture2D(areoleField,flow*vec2(1.217,3.771)+drift);
    vec4 edgeD=texture2D(glazeField,.074*flow+drift+.152);
    float broadShade=.352+.622*(washC.a-.5)+.199*(edgeD.a-.5);
    float sideSpray=smoothstep(.413,.957,serial+.123*levelP)*.139;
    float marbled=broadShade+sideSpray+.296*(miss.a-.5)+.104*(pepper.a-.5)
      +.107*(pinholes.a-.5)-.032*beam+.074*flow.x*sin(43.*serial);
    float island=.321*smoothstep(.475,.544,marbled)+.679*smoothstep(.542,.579,marbled);
    float edging=smoothstep(.33,.68,edgeD.a);
    vec3 jade=mix(vec3(.016,.071,.008),vec3(.086,.186,.035),.176+.472*serial+.098*narrow);
    vec3 lightPatch=mix(vec3(.206,.338,.05),vec3(.699,.643,.248),.634*edging+.228);
    vec3 hue=mix(jade,lightPatch,island);
    hue*=1.+.241*(miss.a-.5)+.193*(pinholes.a-.492);
    float toast=smoothstep(.952,.991,longitudinal+.043*(pepper.a-.5))*smoothstep(.456,.945,serial);
    hue=mix(hue,vec3(.216,.089,.022),toast);
`;
