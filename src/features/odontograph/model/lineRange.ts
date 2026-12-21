import type { LineSegment } from './inverseWheelConstruction';
import type { PenState } from './patternWheel';

/*
 * Linjemönstret är en följd av segment med längd i millimeter.
 * Segmenten har inga absoluta koordinater. Dessa räknas fram genom
 * att summera längderna från vänster till höger.
 *
 * Exempel: längderna 3, 4 och 3 ger intervallen [0, 3], [3, 7], [7, 10].
 * Gemensamma ändpunkter har ingen egen längd.
 *
 * Remsan är linjär, men motsvarar ett helt varv på hjulet.
 * Därför möts remsans första och sista punkt på det fysiska hjulet.
 * separateStart markerar en geometrisk separation vid segmentets början.
 */

/**
 * Ändrar penntillståndet inom ett linjärt område [start, end].
 *
 * Exempel: ett lyft segment [3, 10] målas till skrivande inom [4, 5].
 * Resultatet blir lyft [3, 4], skrivande [4, 5], lyft [5, 10].
 *
 * Förutsätter giltiga segmentlängder och start <= end.
 * Området går inte runt nollpunkten; det är en linjär operation.
 * Indata ändras inte. En ny lista byggs upp från vänster till höger.
 */
export function paintLineRange(
    segments: readonly LineSegment[],
    start: number,
    end: number,
    state: PenState
): LineSegment[] {
    const result: LineSegment[] = [];

    /**
     * Lägger till en del av ett segment i resultatet.
     * Funktionen är lokal eftersom den arbetar med just denna resultatlista.
     * Den tar även hand om sammanslagning så att vi inte behöver göra
     * ett separat genomlopp efter intervalluppdelningen.
     */
    function append(
        lengthMm: number,
        state: PenState,
        separateStart = false
    ): void {
        // En del kan ha längden noll, t.ex. när målningen börjar
        // exakt vid det befintliga segmentets vänstra gräns.
        if (lengthMm <= 0) {
            return;
        }

        const previousSegment = result[result.length - 1];

        // Samma penntillstånd räcker inte alltid för sammanslagning.
        // En uttrycklig separation måste bevaras även mellan två lyfta delar.
        const canMerge =
            previousSegment?.state === state && !separateStart;

        if (canMerge) {
            // Behåll föregående segments egenskaper och dess startmarkering.
            // Ersätt objektet i stället för att ändra dess readonly-fält.
            result[result.length - 1] = {
                ...previousSegment,
                lengthMm: previousSegment.lengthMm + lengthMm
            };
        } else {
            result.push({
                state,
                lengthMm,
                separateStart
            });
        }
    }

    // Löpande absolut avstånd från remsans början, i millimeter.
    let segmentStart = 0;

    for (const segment of segments) {
        const segmentEnd = segmentStart + segment.lengthMm;

        // Projicera målningsområdets båda gränser på det aktuella segmentet.
        // Math.min begränsar uppåt till segmentEnd.
        // Math.max begränsar nedåt till segmentStart.
        // Resultatet ligger därför alltid inom det aktuella segmentet.
        // Om målningen ligger helt utanför blir båda klippunkterna lika.
        const paintStart = Math.max(
            segmentStart,
            Math.min(segmentEnd, start)
        );

        const paintEnd = Math.max(
            segmentStart,
            Math.min(segmentEnd, end)
        );

        // Exempel: segment [3, 10], målning [4, 5].
        // paintStart = 4, paintEnd = 5.
        // Vänster del: 1 mm, målad del: 1 mm, höger del: 5 mm.
        // Summan är 7 mm, precis som före målningen.
        const leftLength = paintStart - segmentStart;
        const paintedLength = paintEnd - paintStart;
        const rightLength = segmentEnd - paintEnd;

        // En befintlig geometrisk separation hör till den ursprungliga
        // startpunkten, inte till varje ny del som uppstår vid uppdelningen.
        const hasSeparation =
            !!segment.separateStart && segment.state === 'lifted';

        // Del 1: området före målningen behåller sitt tillstånd.
        append(leftLength, segment.state, hasSeparation);

        // Del 2: det målade området får det valda tillståndet.
        // Bevara separationen endast om denna del börjar vid den gamla
        // startpunkten och fortfarande är lyft.
        const preservePaintedSeparation =
            paintStart === segmentStart &&
            hasSeparation &&
            state === 'lifted';

        append(paintedLength, state, preservePaintedSeparation);

        // Del 3: området efter målningen behåller sitt tillstånd.
        // Om båda klippunkterna ligger vid segmentets början är detta
        // hela det gamla segmentet. Då måste startmarkeringen följa med.
        const preserveRightSeparation =
            paintEnd === segmentStart && hasSeparation;

        append(rightLength, segment.state, preserveRightSeparation);

        // Nästa segments början är det aktuella segmentets slut.
        segmentStart = segmentEnd;
    }

    return result;
}

/**
 * Returnerar index för alla segment som ingår i för korta områden.
 * Ett område kan bestå av flera segment med samma penntillstånd.
 * Geometriska separationer påverkar INTE denna gruppering.
 *
 * Exempel: skriv 0,5 mm + lyft 8 mm + skriv 1 mm.
 * Första och sista skrivsegmentet möts på hjulet och bildar tillsammans
 * ett skrivande område på 1,5 mm, inte två isolerade områden.
 */
export function shortLineAreas(
    segments: readonly LineSegment[],
    minimum: number
): Set<number> {
    // En grupp lagrar total längd och index i den ursprungliga listan.
    // Indexen behövs för att gränssnittet ska kunna markera rätt segment.
    const runs: {
        state: PenState;
        length: number;
        indices: number[];
    }[] = [];

    // Steg 1: gruppera linjärt angränsande segment med samma tillstånd.
    segments.forEach((segment, index) => {
        const previousRun = runs[runs.length - 1];

        if (previousRun?.state === segment.state) {
            previousRun.length += segment.lengthMm;
            previousRun.indices.push(index);
        } else {
            runs.push({
                state: segment.state,
                length: segment.lengthMm,
                indices: [index]
            });
        }
    });

    // Steg 2: slut cirkeln. Första och sista gruppen kan vara ett område.
    // Kontrollera att det finns minst två grupper så att en ensam grupp
    // inte adderas till sig själv och sedan tas bort.
    const firstRun = runs[0];
    const lastRun = runs[runs.length - 1];

    if (runs.length > 1 && firstRun.state === lastRun.state) {
        firstRun.length += lastRun.length;
        firstRun.indices.push(...lastRun.indices);
        runs.pop();
    }

    // Steg 3: välj för korta grupper och samla deras ursprungliga index.
    // Toleransen 1e-8 mm undviker att små flyttalsfel vid gränsvärdet
    // gör att ett område felaktigt markeras som för kort.
    const tolerance = 1e-8;
    const shortIndices = new Set<number>();

    for (const run of runs) {
        if (run.length < minimum - tolerance) {
            for (const index of run.indices) {
                shortIndices.add(index);
            }
        }
    }

    return shortIndices;
}

/**
 * Växlar en geometrisk separation vid ett avstånd i millimeter.
 * Markeringen har ingen längd och ändrar inte penntillståndet.
 *
 * Två fall:
 * 1. Avståndet ligger vid en befintlig gräns mellan lyfta segment:
 *    växla separateStart på det högra segmentet.
 * 2. Avståndet ligger inuti ett lyft segment:
 *    dela segmentet i två och markera början av den högra delen.
 * Övriga fall lämnar mönstret oförändrat.
 */
export function toggleLineSeparation(
    segments: readonly LineSegment[],
    distance: number
): LineSegment[] {
    const tolerance = 1e-8;

    const totalLength = segments.reduce(
        (sum, segment) => sum + segment.lengthMm,
        0
    );

    // 0 mm och totalLength är samma punkt på det cirkulära hjulet.
    // Normalisera bara slutpunkten, inte godtyckliga avstånd utanför remsan.
    if (Math.abs(distance - totalLength) < tolerance) {
        distance = 0;
    }

    let segmentStart = 0;

    for (let index = 0; index < segments.length; index++) {
        const segment = segments[index];
        const segmentEnd = segmentStart + segment.lengthMm;

        // FALL 1: markeringen ligger vid en redan existerande gräns.
        const isAtStart = Math.abs(distance - segmentStart) < tolerance;

        if (isAtStart) {
            // Vid index 0 är föregående segment det sista i listan.
            // Modulo gör att indexet går runt cirkeln utan specialfall.
            const previousIndex =
                (index + segments.length - 1) % segments.length;

            const previousSegment = segments[previousIndex];

            // En separation behövs bara mellan två lyfta områden.
            // Vid byte av penntillstånd finns redan en naturlig gräns.
            if (
                segment.state !== 'lifted' ||
                previousSegment.state !== 'lifted'
            ) {
                return [...segments];
            }

            // Bygg en ny lista. Endast segmentet vid gränsen ersätts.
            // Att stänga av markeringen slår inte fysiskt ihop listans
            // två segment här; det sker i eventuell senare sammanslagning.
            return segments.map((item, itemIndex) => {
                if (itemIndex === index) {
                    return {
                        ...item,
                        separateStart: !item.separateStart
                    };
                }

                return item;
            });
        }

        // FALL 2: markeringen ligger strikt inuti ett lyft segment.
        // Toleransen hindrar att vi skapar nästan noll långa delar.
        const isInside =
            distance > segmentStart + tolerance &&
            distance < segmentEnd - tolerance;

        if (isInside && segment.state === 'lifted') {
            // Exempel: [3, 10] delas vid 5 till längderna 2 och 5 mm.
            // Vänster del behåller eventuell tidigare startmarkering.
            const leftSegment: LineSegment = {
                ...segment,
                lengthMm: distance - segmentStart
            };

            // Höger del börjar vid den nya geometriska separationen.
            const rightSegment: LineSegment = {
                state: segment.state,
                lengthMm: segmentEnd - distance,
                separateStart: true
            };

            // Ersätt endast det delade segmentet. Alla övriga ligger kvar
            // i samma ordning och med samma längder som tidigare.
            return [
                ...segments.slice(0, index),
                leftSegment,
                rightSegment,
                ...segments.slice(index + 1)
            ];
        }

        segmentStart = segmentEnd;
    }

    // Ingen giltig gräns hittades. Returnera en ny lista med samma innehåll.
    return [...segments];
}
