import {level} from './cycle.js';
import {leagueStanding} from '../../wasm/client-logic.js';

export function standing(xp){
  return xp===undefined?leagueStanding({level:level()}):leagueStanding({xp});
}
