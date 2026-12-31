/*
 * jDigiClock plugin 3.2
 *
 * http://www.radoslavdimov.com/jquery-plugins/jquery-plugin-digiclock/
 *
 * Copyright (c) 2009 Radoslav Dimov
 *
 * Dual licensed under the MIT and GPL licenses:
 * http://www.opensource.org/licenses/mit-license.php
 * http://www.gnu.org/licenses/gpl.html
 *
 * 17-NOV-2013:  2.1.1 Modified by Andrew Mercer to use offset from Server Time. Allows display of other timezones.
 * 08-FEB-2015:  2.1.2 Adapted to use Yahoo weather (AccuWeather not working) and JSONP (No proxy)
 * 21-MAR-2015:  2.1.3 Added .promise().done(function () {}) reference for compatibility with later jquery versions
 *                     Avoids repeated sliding panels on left/right clicks. Based on update by s4ty at
 *                     http://www.jquery-board.de/threads/3458-jDigiClock/page4
 *                     Doc here : http://www.baldwhiteguy.co.nz/jdigiclock/
 * 31-MAY-2016:  2.1.4 Adapted to have only 1 single view page, added French language
 * 13-JAN-2017:  2.1.5 Fixed Yahoo API connection issues 
 * 5-JAN-2019:   3.0.0 Migrated to undocumented MeteoFrance API
 * 7-AUG-2020:   3.0.1 Change of API for sunrise / sunset
 * 11-APR-2021   3.0.2 Fix MeteoFrance API
 * 5-MAY-2021    3.1 Add seasonal average
 * 24-FEB-2022   3.2 Add rainfall and wind gust
 * 23-SEP-2023   3.2.1 Fix API Normals (switched to long & lat) 
 * 8-APR-2026   3.2.2  Fix Meteofrance URLs
 * 28-DEC-2026  3.3  Rain: upcoming mm weighted by Meteofrance probability, instead of the raw daily sum (option pluiePonderee)
 * 31-DEC-2026  3.4  Tap or swipe the forecasts to switch between 4 x 6h blocks (night, morning, afternoon, evening) and the next 4 days. Always starts on 6h blocks when the page loads
 *                
 *
 * Dual licensed under the MIT and GPL licenses:
 * http://www.opensource.org/licenses/mit-license.php
 * http://www.gnu.org/licenses/gpl.html
 *
 
 */


(function($) {
    $.fn.extend({

        jdigiclock: function(options) {

            var defaults = {
                imagesPath: '/dashboard/jdigiclock/images/',
                lang: 'fr',
                am_pm: false,
                weatherLocationCode: '751170', // Meteofrance city code
                weatherLocationCoord: 'lat=48.871916&lon=2.33923', // Latitude & Longitude
                weatherUpdate: 59,
                pluiePonderee: true, // true = mm à venir x probabilité de pluie, false = mm bruts du jour (ancienne version)
                svrOffset: 0   
            };

            var regional = [];
            regional['fr'] = {
                monthNames: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'],
                dayNames: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
                dayParts: ['Nuit', 'Matin', 'Après-midi', 'Soirée'], // 0h-6h, 6h-12h, 12h-18h, 18h-24h
                lang: 'fr'
            }
            regional['en'] = {
                monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                dayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                dayParts: ['Night', 'Morning', 'Afternoon', 'Evening'],
                lang: 'en'
            }


            var options = $.extend(defaults, options);

            return this.each(function() {
                
                var $this = $(this);
                var o = options;
                $this.imagesPath = o.imagesPath;
                $this.lang = regional[o.lang] == undefined ? regional['en'] : regional[o.lang];
                $this.am_pm = o.am_pm;
                $this.weatherLocationCode = o.weatherLocationCode;
                $this.weatherLocationCoord = o.weatherLocationCoord;
                $this.weatherUpdate = o.weatherUpdate;
                $this.pluiePonderee = o.pluiePonderee;
                $this.mode6h = true; // blocs de 6h à l'ouverture de la page, false = jours
                $this.svrOffset = o.svrOffset;
                $this.clockImagesPath = o.imagesPath + 'clock/';
                $this.weatherImagesPath = o.imagesPath + 'picto/';
                $this.currDate = '';
                $this.timeUpdate = '';


                var html = '<div id="plugin_container">';
                html    += '<div id="clock"></div>';
                html    += '<div id="weather"></div>';
                html    += '</div>';

                $this.html(html);

                $this.find('#weather').html('<p class="loading">Update Weather ...<br><span style="font-size:16px;"><img src="' + $this.imagesPath + 'refresh_grey.png" alt="reload" title="reload" id="reload" /> Reload</span></p>');

                $this.displayClock($this);

                $this.displayWeather($this);               

            });
        }
    });
   



    $.fn.displayClock = function(el) {
        $.fn.getTime(el);
        if (el.meteo && el.mode6h && new Date().getMinutes() == 0)
            $.fn.showForecast(el); // le bloc de 6h en cours a pu changer
        setTimeout(function() {$.fn.displayClock(el)}, $.fn.delay());
    }

    $.fn.displayWeather = function(el) {
        $.fn.getWeather(el);
        if (el.weatherUpdate > 0) {
            setTimeout(function() {$.fn.displayWeather(el)}, (el.weatherUpdate * 60 * 1000));
        }
    }

    $.fn.delay = function() {
        var now = new Date();
        var delay = (60 - now.getSeconds()) * 1000;
        
        return delay;
    }

    $.fn.getTime = function(el) {
        var localtime = new Date();
        var now = new Date(localtime.getTime() - el.svrOffset);
        var old = new Date();
        old.setTime(now.getTime() - 60000);
        
        var now_hours, now_minutes, old_hours, old_minutes, timeOld = '';
        now_hours =  now.getHours();
        now_minutes = now.getMinutes();
        old_hours =  old.getHours();
        old_minutes = old.getMinutes();

        if (el.am_pm) {
            var am_pm = now_hours > 11 ? 'pm' : 'am';
            now_hours = ((now_hours > 12) ? now_hours - 12 : now_hours);
            old_hours = ((old_hours > 12) ? old_hours - 12 : old_hours);
        } 

        now_hours   = ((now_hours <  10) ? "0" : "") + now_hours;
        now_minutes = ((now_minutes <  10) ? "0" : "") + now_minutes;
        old_hours   = ((old_hours <  10) ? "0" : "") + old_hours;
        old_minutes = ((old_minutes <  10) ? "0" : "") + old_minutes;
        // date
        el.currDate = el.lang.dayNames[now.getDay()] + '&nbsp;' + now.getDate() + '&nbsp;' + el.lang.monthNames[now.getMonth()];
        // time update
        el.timeUpdate = now_hours + ':' + now_minutes;

        var firstHourDigit = old_hours.substr(0,1);
        var secondHourDigit = old_hours.substr(1,1);
        var firstMinuteDigit = old_minutes.substr(0,1);
        var secondMinuteDigit = old_minutes.substr(1,1);
        
        timeOld += '<div id="hours"><div class="line"></div>';
        timeOld += '<div id="hours_bg"><img src="' + el.clockImagesPath + 'clockbg1.png" /></div>';
        timeOld += '<img src="' + el.clockImagesPath + firstHourDigit + '.png" id="fhd" class="first_digit" />';
        timeOld += '<img src="' + el.clockImagesPath + secondHourDigit + '.png" id="shd" class="second_digit" />';
        timeOld += '</div>';
        timeOld += '<div id="minutes"><div class="line"></div>';
        if (el.am_pm) {
            timeOld += '<div id="am_pm"><img src="' + el.clockImagesPath + am_pm + '.png" /></div>';
        }
        timeOld += '<div id="minutes_bg"><img src="' + el.clockImagesPath + 'clockbg1.png" /></div>';
        timeOld += '<img src="' + el.clockImagesPath + firstMinuteDigit + '.png" id="fmd" class="first_digit" />';
        timeOld += '<img src="' + el.clockImagesPath + secondMinuteDigit + '.png" id="smd" class="second_digit" />';
        timeOld += '</div>';

        el.find('#clock').html(timeOld);

        // set minutes
        if (secondMinuteDigit != '9') {
            firstMinuteDigit = firstMinuteDigit + '1';
        }

        if (old_minutes == '59') {
            firstMinuteDigit = '511';
        }

        setTimeout(function() {
            $('#fmd').attr('src', el.clockImagesPath + firstMinuteDigit + '-1.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg2.png');
        },200);
        setTimeout(function() { $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg3.png')},250);
        setTimeout(function() {
            $('#fmd').attr('src', el.clockImagesPath + firstMinuteDigit + '-2.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg4.png');
        },400);
        setTimeout(function() { $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg5.png')},450);
        setTimeout(function() {
            $('#fmd').attr('src', el.clockImagesPath + firstMinuteDigit + '-3.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg6.png');
        },600);

        setTimeout(function() {
            $('#smd').attr('src', el.clockImagesPath + secondMinuteDigit + '-1.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg2.png');
        },200);
        setTimeout(function() { $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg3.png')},250);
        setTimeout(function() {
            $('#smd').attr('src', el.clockImagesPath + secondMinuteDigit + '-2.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg4.png');
        },400);
        setTimeout(function() { $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg5.png')},450);
        setTimeout(function() {
            $('#smd').attr('src', el.clockImagesPath + secondMinuteDigit + '-3.png');
            $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg6.png');
        },600);

        setTimeout(function() {$('#fmd').attr('src', el.clockImagesPath + now_minutes.substr(0,1) + '.png')},800);
        setTimeout(function() {$('#smd').attr('src', el.clockImagesPath + now_minutes.substr(1,1) + '.png')},800);
        setTimeout(function() { $('#minutes_bg img').attr('src', el.clockImagesPath + 'clockbg1.png')},850);

        // set hours
        if (now_minutes == '00') {
           
            if (el.am_pm) {
                if (now_hours == '00') {                   
                    firstHourDigit = firstHourDigit + '1';
                    now_hours = '12';
                } else if (now_hours == '01') {
                    firstHourDigit = '001';
                    secondHourDigit = '111';
                } else {
                    firstHourDigit = firstHourDigit + '1';
                }
            } else {
                if (now_hours != '10') {
                    firstHourDigit = firstHourDigit + '1';
                }

                if (now_hours == '20') {
                    firstHourDigit = '1';
                }

                if (now_hours == '00') {
                    firstHourDigit = firstHourDigit + '1';
                    secondHourDigit = secondHourDigit + '11';
                }
            }

            setTimeout(function() {
                $('#fhd').attr('src', el.clockImagesPath + firstHourDigit + '-1.png');
                $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg2.png');
            },200);
            setTimeout(function() { $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg3.png')},250);
            setTimeout(function() {
                $('#fhd').attr('src', el.clockImagesPath + firstHourDigit + '-2.png');
                $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg4.png');
            },400);
            setTimeout(function() { $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg5.png')},450);
            setTimeout(function() {
                $('#fhd').attr('src', el.clockImagesPath + firstHourDigit + '-3.png');
                $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg6.png');
            },600);

            setTimeout(function() {
            $('#shd').attr('src', el.clockImagesPath + secondHourDigit + '-1.png');
            $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg2.png');
            },200);
            setTimeout(function() { $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg3.png')},250);
            setTimeout(function() {
                $('#shd').attr('src', el.clockImagesPath + secondHourDigit + '-2.png');
                $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg4.png');
            },400);
            setTimeout(function() { $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg5.png')},450);
            setTimeout(function() {
                $('#shd').attr('src', el.clockImagesPath + secondHourDigit + '-3.png');
                $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg6.png');
            },600);

            setTimeout(function() {$('#fhd').attr('src', el.clockImagesPath + now_hours.substr(0,1) + '.png')},800);
            setTimeout(function() {$('#shd').attr('src', el.clockImagesPath + now_hours.substr(1,1) + '.png')},800);
            setTimeout(function() { $('#hours_bg img').attr('src', el.clockImagesPath + 'clockbg1.png')},850);
        }
    }

    // Probabilité de pluie / neige (%) par fin de période de 6h : 06h, 12h, 18h, 00h UTC
    $.fn.risquesPluie = function(data) {
        var risques = {};
        $.each(data.properties.probability_forecast || [], function (n, proba) {
            var risque_max = Math.max(proba.rain_hazard_6h || 0, proba.snow_hazard_6h || 0);
            risques[new Date(proba.time).getTime()] = {
                pluie: typeof proba.rain_hazard_6h === 'number' ? risque_max : 100,
                neige: typeof proba.snow_hazard_6h === 'number' ? risque_max : 100 // souvent null entre J+2 et J+3 : mm bruts
            };
        });
        return risques;
    }

    // Pluie d'un créneau en mm, pondérée par sa probabilité si l'option pluiePonderee est active
    $.fn.pluieCreneau = function(el, creneau, risques) {
        // Une seule durée est renseignée par créneau. Neige en mm d'eau, comme la pluie
        var mm_pluie = 0, mm_neige = 0;
        $.each(['1h', '3h', '6h', '12h', '24h'], function (k, duree) {
            mm_pluie += creneau['rain_' + duree] || 0;
            mm_neige += creneau['snow_' + duree] || 0;
        });
        if (!el.pluiePonderee)
            return mm_pluie + mm_neige;

        var six_heures = 6 * 3600 * 1000;
        var risque = risques[Math.ceil(new Date(creneau.time).getTime() / six_heures) * six_heures] || { pluie: 100, neige: 100 }; // inconnu : mm bruts
        return (mm_pluie * risque.pluie + mm_neige * risque.neige) / 100;
    }

    // Les 4 prochains jours
    $.fn.forecastJours = function(el) {
        return $.map(el.meteo.data.properties.daily_forecast.slice(1, 5), function (prevision) {
            var jour = prevision.time.substring(0, 10);
            var d_date = new Date(prevision.time);
            return {
                titre: el.lang.dayNames[d_date.getDay()] + '&nbsp;' + d_date.getDate(),
                pluie: el.meteo.pluie[jour],
                rafales: el.meteo.rafales[jour],
                icone: prevision.daily_weather_icon,
                description: prevision.daily_weather_description,
                T_min: prevision.T_min,
                T_max: prevision.T_max
            };
        });
    }

    // Les 4 prochains blocs de 6h (heure locale), en commençant par le bloc en cours : seules ses heures restantes comptent
    $.fn.forecast6h = function(el) {
        var maintenant = new Date();
        var heure_en_cours = new Date(maintenant).setMinutes(0, 0, 0);
        var blocs = [];

        for (var n = 0; n < 4; n++) {
            var debut = new Date(maintenant);
            debut.setHours((Math.floor(maintenant.getHours() / 6) + n) * 6, 0, 0, 0);
            var fin = new Date(debut);
            fin.setHours(debut.getHours() + 6);

            var temperatures = [], creneaux = [], creneaux_pluie = [], pluie = 0, rafales = 0;
            $.each(el.meteo.data.properties.forecast, function (k, creneau) {
                var heure = new Date(creneau.time).getTime();
                // Température : valeur instantanée, on prend les deux bornes du bloc
                if (heure >= Math.max(debut.getTime(), heure_en_cours) && heure <= fin.getTime())
                    temperatures.push(creneau.T);
                // Le reste porte sur le créneau qui se termine à "time"
                if (heure > Math.max(debut.getTime(), maintenant.getTime()) && heure <= fin.getTime()) {
                    var mm = $.fn.pluieCreneau(el, creneau, el.meteo.risques);
                    pluie += mm;
                    rafales = Math.max(rafales, creneau.wind_speed_gust || 0);
                    creneaux.push(creneau);
                    if (mm > 0)
                        creneaux_pluie.push(creneau);
                }
            });
            if (creneaux.length == 0)
                continue; // pas de données pour ce bloc

            // Icône la plus fréquente du bloc, parmi les heures de verglas ou à défaut de neige, même s'il n'y en a qu'une,
            // sinon parmi les heures de pluie s'il pleut au moins un tiers du temps
            var creneaux_verglas = creneaux.filter(function (creneau) { return /vergla/i.test(creneau.weather_description); });
            var creneaux_neige = creneaux.filter(function (creneau) { return /neige|flocon/i.test(creneau.weather_description); });
            var candidats = creneaux_verglas.length ? creneaux_verglas
                          : creneaux_neige.length ? creneaux_neige
                          : creneaux_pluie.length * 3 >= creneaux.length ? creneaux_pluie : creneaux;
            var compte = {}, choix = candidats[0];
            $.each(candidats, function (k, creneau) {
                compte[creneau.weather_icon] = (compte[creneau.weather_icon] || 0) + 1;
            });
            $.each(candidats, function (k, creneau) {
                if (compte[creneau.weather_icon] > compte[choix.weather_icon])
                    choix = creneau;
            });

            blocs.push({
                titre: '<span class="daypart_day">' + el.lang.dayNames[debut.getDay()] + '&nbsp;' + debut.getDate() + '</span>'
                     + '<span class="daypart">' + el.lang.dayParts[debut.getHours() / 6] + '</span>',
                pluie: Math.round(pluie * 10) / 10,
                rafales: rafales,
                icone: choix.weather_icon,
                description: choix.weather_description,
                T_min: Math.min.apply(null, temperatures),
                T_max: Math.max.apply(null, temperatures)
            });
        }
        return blocs;
    }

    // Affiche le bandeau des 4 prévisions selon le mode courant
    $.fn.showForecast = function(el) {
        var html = '';
        $.each(el.mode6h ? $.fn.forecast6h(el) : $.fn.forecastJours(el), function (n, prevision) {
            html += '<li><div class="pluieprevisionjour">';
            if (prevision.pluie > 0)
                html += '<span style="background-color: #2B2B32CC;text-align:left;margin-left:4px;"><img style="width:10px;" src="' + el.imagesPath + 'rain_forecast.png">&nbsp;' + prevision.pluie + ' <span style="font-size:80%">mm</span>&nbsp;</span>';
            html += '</div>';
            if (prevision.rafales > 0)
                html += '<div class="rafalesprevisionjour"><span style="background-color: #ED1C2388;text-align:right;margin-right:3px;">&nbsp;' + Math.ceil(prevision.rafales * 3.6 / 5) * 5 + ' <span style="font-size:80%">km/h</span>&nbsp;</span></div>';
            html += '<p class="dayname">' + prevision.titre + '</p>'
                  + '<img style="position: relative; top: -20px;" src="' + el.weatherImagesPath + prevision.icone + '.svg" alt="' + prevision.description + '" title="' + prevision.description + '" />'
                  + '<div class="daytemp">' + Math.round(prevision.T_min) + '&deg;&nbsp;/&nbsp;' + Math.round(prevision.T_max) + '&deg;</div></li>';
        });
        el.find('#forecast').html(html);
        el.find('#forecast_dots').toggleClass('jours', !el.mode6h);
    }

    // Bascule 6 h / jours : le bandeau se retourne, puis revient avec les autres prévisions
    $.fn.switchForecast = function(el) {
        el.mode6h = !el.mode6h;
        el.find('#forecast').addClass('flip');
        clearTimeout(el.timerFlip);
        el.timerFlip = setTimeout(function() {
            $.fn.showForecast(el);
            el.find('#forecast').removeClass('flip');
        }, 200); // durée de la transition CSS
    }

 $.fn.getWeather = function(el) {

    /*$.ajaxSetup({
        crossOrigin: true,
        proxy: proxyGoogleCrossOrigin
    }); */
    

    // On récupère les prévisions journalières
    $.getJSON('https://rwg.meteofrance.com/internet2018client/2.0/forecast?id=' + el.weatherLocationCode + '&instants=&day=5&token=__Wj7dVSTjV9YGu1guveLyDq0g7S7TfTjaHBTPTpO0kj8__' // http://ws.meteofrance.com/ws/getDetail/france/'+ el.weatherLocationCode + '.json'
        , function (data) {

            // On met à jour les data que si l'API a retourné des données
            if (typeof data !== 'undefined' && data != null) {
 
                // 1er élèment du forecast 48h. On fait la moyenne entre Min et Max (déprécié)
                //var temp_now = Math.round(( parseFloat(data.result.previsions48h[Object.keys(data.result.previsions48h)[0]].temperatureMin) + parseFloat(data.result.previsions48h[Object.keys(data.result.previsions48h)[0]].temperatureMax)) / 2) 
                
                // 1er forecast après l'heure actuelle
                var temp_now_utc = new Date();
                temp_now_utc.setMinutes(0);
                temp_now_utc.setSeconds(0);
                temp_now_utc.setMilliseconds(0)
                temp_now_utc = temp_now_utc.toISOString();

                // On récupère le forecast de la bonne heure (heure suivante)
                i = 0;
                while (i + 1 < data.properties.forecast.length) {
                    var forecast_time = new Date(data.properties.forecast[i].time).toISOString(); // UTC
                    i=i+1;
                    if (forecast_time >= temp_now_utc) {
                        break;
                    }
                }

                // On récupère le max des vents rafales pour chaque jour (max de toutes les heures)
                var vents_rafales_array = [];
                for (j=0; j< data.properties.forecast.length; j++) {
                    date_vent = data.properties.forecast[j].time.substring(0, 10);
                    if (typeof vents_rafales_array[date_vent]  == 'undefined'  ||  data.properties.forecast[j].wind_speed_gust > vents_rafales_array[date_vent]) {
                        vents_rafales_array[date_vent] = data.properties.forecast[j].wind_speed_gust;
                    }
                }

                // On calcule la pluie prévue pour chaque jour, en mm
                var pluie_array = {};
                var risques = $.fn.risquesPluie(data);
                if (el.pluiePonderee) {
                    // Somme des (mm de chaque créneau à venir x probabilité de pluie de sa période de 6h)
                    $.each(data.properties.forecast, function (n, creneau) {
                        var fin = new Date(creneau.time).getTime(); // "time" est la fin du créneau
                        if (fin <= new Date().getTime())
                            return; // créneau déjà passé : on ne compte pas la pluie déjà tombée

                        var jour = new Date(fin - 1).toISOString().substring(0, 10); // 00h UTC appartient à la veille
                        pluie_array[jour] = (pluie_array[jour] || 0) + $.fn.pluieCreneau(el, creneau, risques);
                    });

                    $.each(pluie_array, function (jour, mm) {
                        pluie_array[jour] = Math.round(mm * 10) / 10;
                    });
                }
                else { // Ancienne version : total brut du jour, y compris la pluie déjà tombée
                    $.each(data.properties.daily_forecast, function (n, prevision) {
                        pluie_array[prevision.time.substring(0, 10)] = prevision.total_precipitation_24h;
                    });
                }

                var forecast_now = data.properties.forecast[i].T;
                var curr_temp = '<p class="temp">' + String(forecast_now) 
                               + '&deg;<span class="metric">'
                               + 'C' + '</span></p>';

                 el.find('#weather').css('background','url(' + el.weatherImagesPath + data.properties.forecast[i].weather_icon  + '.svg) ');
                 el.find('#weather').css('background-repeat','no-repeat');
                 el.find('#weather').css('background-position','50% -35%');
                 el.find('#weather').css('background-size','50%');
                                     
                day_min = data.properties.daily_forecast[0].T_min;
                day_max = data.properties.daily_forecast[0].T_max;

                var jour_pluie = data.properties.daily_forecast[0].time.substring(0, 10);
                var pluieprevision = "";
                if (pluie_array[jour_pluie] > 0)
                    pluieprevision = '<p style="color:#83C5E0;font-size:10pt;position:absolute;margin:15px 0px 0 -9px;"><img width="14px" src="' + el.imagesPath + 'rain_forecast.png">&nbsp;' + pluie_array[jour_pluie] + '<span style="font-size:70%">&nbsp;mm</span></p>';
                         
                var rafales = "";
                var jour_rafales = data.properties.daily_forecast[0].time.substring(0, 10);
                if (typeof vents_rafales_array[jour_rafales] !== 'undefined' && vents_rafales_array[jour_rafales] > 0) {
                    var rafales_kmh = Math.ceil(vents_rafales_array[jour_rafales] * 3.6 / 5) * 5;
                    rafales = '<p style="color:#ffffff;background-color:#ED1C2388;font-size:10pt;line-height:13px;position:absolute;margin:39px 0px 0 -5px;">&nbsp;' + rafales_kmh + ' <span style="font-size:80%">km/h</span>&nbsp;</p>';
                }

                var weather = '<div id="local"><p class="city">' 
                             + data.properties.name
                             + '</p>' 
                             + pluieprevision
                             + rafales
                             + '<p class="high_low">' 
                             + Math.round(day_min)
                             + '&deg;&nbsp;/&nbsp;' 
                             + Math.round(day_max)
                             + '&deg;</p>'
                             + '<p id="normales"></p>' 
                             + '</div>';

                 weather += '<div id="temp"><p id="date">' 
                         + el.currDate 
                         + '</p>' 
                         + curr_temp + '</div>';

                 el.find('#weather').html(weather);


                 el.find('#weather').append('<ul id="forecast"></ul>');
                 // Conservé pour pouvoir basculer jours / 6 h sans rappeler l'API
                 el.meteo = { data: data, pluie: pluie_array, rafales: vents_rafales_array, risques: risques };

                el.find('#weather').append('<div id="bottom"><div id="soleil"></div>'
                    + '<div id="forecast_dots"><i></i><i></i></div>'
                    + '<div id="update"><img src="' + el.imagesPath + 'refresh_grey.png" alt="reload" title="reload" id="reload" />' + el.timeUpdate + '</div></div>');

                $.fn.showForecast(el);
                var toucher;
                el.find('#forecast, #forecast_dots').click(function() {
                    $.fn.switchForecast(el);
                });
                el.find('#forecast').on('touchstart', function(e) {
                    toucher = e.originalEvent.touches[0];
                }).on('touchend', function(e) {
                    var fin = e.originalEvent.changedTouches[0];
                    var dx = Math.abs(fin.clientX - toucher.clientX), dy = Math.abs(fin.clientY - toucher.clientY);
                    if (dx > 40 && dx > dy) { // glissement horizontal
                        e.preventDefault(); // pas de clic en plus
                        $.fn.switchForecast(el);
                    }
                });
                
                sunrise = new Date( data.properties.daily_forecast[0].sunrise_time );
                sunrise_formatted = sunrise.getHours() + "h" + (sunrise.getMinutes()<10?'0':'') + sunrise.getMinutes();
                sunset = new Date( data.properties.daily_forecast[0].sunset_time );
                sunset_formatted = sunset.getHours() + "h" + (sunset.getMinutes()<10?'0':'') + sunset.getMinutes();

                // SVG plutôt qu'emojis : même taille pour le soleil et la lune sur tous les appareils
                var icone_soleil = '<svg class="astre" viewBox="3 3 18 18"><circle cx="12" cy="12" r="4.6" fill="currentColor"/>'
                                 + '<path d="M12 3.9v1.7M12 18.4v1.7M3.9 12h1.7M18.4 12h1.7M6.3 6.3l1.2 1.2M16.5 16.5l1.2 1.2M17.7 6.3l-1.2 1.2M7.5 16.5l-1.2 1.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
                var icone_lune = '<svg class="astre" viewBox="3 3 18 18"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor"/></svg>';
                soleil = icone_soleil + '&nbsp;' + sunrise_formatted + '&nbsp;&nbsp;&nbsp;' + icone_lune + '&nbsp;' + sunset_formatted;
                el.find('#soleil').append(soleil);

                // On récupère les info de coucher / lever soleil -> deprécié
                /* 
                $.ajaxSetup({
                    crossOrigin: false,
                    proxy: proxyGoogleCrossOrigin
                });
                $.getJSON('https://rwg.meteofrance.com/internet2018client/2.0/ephemeris?lat=' + el.lat + '&lon=' + el.lon + '&token=__Wj7dVSTjV9YGu1guveLyDq0g7S7TfTjaHBTPTpO0kj8__' // https://api.sunrise-sunset.org/json?lat=48.887489&lng=2.32213&formatted=0
                    , function (data) {
                       // On met à jour les data que si l'API a retourné des données
                        if (typeof data !== 'undefined' && data != null) {

                            sunrise = new Date( data.properties.ephemeris.sunrise_time );
                            sunrise_formatted = sunrise.getHours() + "h" + (sunrise.getMinutes()<10?'0':'') + sunrise.getMinutes();
                            sunset = new Date( data.properties.ephemeris.sunset_time );
                            sunset_formatted = sunset.getHours() + "h" + (sunset.getMinutes()<10?'0':'') + sunset.getMinutes();

                            soleil = '<font color="yellow">☀</font> ▲&nbsp;' + sunrise_formatted + '&nbsp;&nbsp;&nbsp;▼&nbsp;' + sunset_formatted;
                            el.find('#soleil').append(soleil);
                        }
                    });
                */


                // On récupère les normales saisnonières
                $.getJSON('https://rwg.meteofrance.com/internet2018client/2.0/normals?' + el.weatherLocationCoord + '&token=__Wj7dVSTjV9YGu1guveLyDq0g7S7TfTjaHBTPTpO0kj8__' // http://ws.meteofrance.com/ws/getDetail/france/'+ el.weatherLocationCode + '.json'
                    , function (data) {

                        // On met à jour les data que si l'API a retourné des données
                        if (typeof data !== 'undefined' && data != null) {
             
                            var today = new Date();
                            const monthNames = ["january", "february", "march", "april", "may", "june","july", "august", "september", "october", "november", "december"];
                            var period = monthNames[today.getMonth()];
                            // On récupère les normales du bon mois
                            var normale_min;
                            var normale_max;
                            i = 0;
                            while (i + 1 < data.properties.stats.length) {
                                if (period == data.properties.stats[i]['period']) {
                                    normale_min = data.properties.stats[i]['T_min'];
                                    normale_max = data.properties.stats[i]['T_max'];
                                    break;
                                }
                                i=i+1;
                            }
                            diff_min = Math.round(day_min- normale_min);
                            if (diff_min > 0) 
                                diff_min_display = "+" + String(diff_min) + "°"; 
                            else if (diff_min < 0) 
                                diff_min_display = String(diff_min) + "°";
                            else
                                diff_min_display = "≈";
                            diff_max = Math.round(day_max- normale_max);
                            if (diff_max > 0) 
                                diff_max_display = "+" + String(diff_max) + "°";
                            else if (diff_max < 0) 
                                diff_max_display =  String(diff_max) + "°";
                            else
                                diff_max_display = "≈";

                            normales = "<span class='normalediff normale_min'>" + diff_min_display + "</span>&nbsp;&nbsp;vs ñ&nbsp;&nbsp;<span class='normalediff normale_max'>" + diff_max_display + "</span>&nbsp;&nbsp;";
                            el.find('#normales').html(normales);

                            if (diff_min < -1) 
                                 el.find('.normale_min').css('color','#1B9BD3');
                            else if (diff_min > 1)
                                el.find('.normale_min').css('color','#ED1C24');
                            else 
                                el.find('.normale_min').css('color','#FFFFFF');

                            if (diff_max < -1) 
                                 el.find('.normale_max').css('color','#1B9BD3');
                            else if (diff_max > 1)
                                el.find('.normale_max').css('color','#ED1C24');
                            else 
                                el.find('.normale_max').css('color','#FFFFFF');
                        }

                    });

            }

            else { // Si pb de connexion à l'API
                // On change la couleur du bouton refresh en rouge
                $('#reload').attr('src', el.imagesPath + 'refresh_red.png');  
            }


            $('#reload').click(function() {
                 /*el.find('#weather').html('');
                 el.find('#weather').css('background', 'url('
                     + el.weatherImagesPath 
                     + 'blank.png) 50% 0 no-repeat'); */
                 $.fn.getWeather(el);
            });
             
        });

     /* $.ajaxSetup({
        crossOrigin: false
    });  */ 


    }
})(jQuery);
