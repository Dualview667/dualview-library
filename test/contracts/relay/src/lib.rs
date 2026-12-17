//! A test contract for recording fixtures. It forwards a token transfer, so the recorded
//! transaction has a nested contract call and a two-level authorization tree.
//! It is not intended for production use.
#![no_std]

use soroban_sdk::{contract, contractimpl, token, Address, Env};

#[contract]
pub struct Relay;

#[contractimpl]
impl Relay {
    /// Moves `amount` of `token` from `from` to `to`, authorized by `from`.
    pub fn relay(env: Env, token: Address, from: Address, to: Address, amount: i128) -> i128 {
        from.require_auth();
        token::Client::new(&env, &token).transfer(&from, &to, &amount);
        amount
    }
}
